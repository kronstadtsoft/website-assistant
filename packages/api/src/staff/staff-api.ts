// The requests of the panel. The identity decides who asks, and the core what they may do.
import type { Chore, Person, Staff } from '@website-assistant/core';
import { Hono, type MiddlewareHandler } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { answerErrors } from '../shared/errors.ts';
import { changesOnlyFrom, neverStored, noLargerThan } from '../shared/guards.ts';
import { refuse } from '../shared/refusals.ts';
import { aiRoutes } from './ai.ts';
import { alertRoutes } from './alerts.ts';
import { auditRoutes } from './audit.ts';
import { backupRoutes } from './backups.ts';
import { conversationRoutes, traceRoutes, turnRoutes } from './conversations.ts';
import { type Identity, isFor, type Requester, sessionOf } from './identity.ts';
import { peopleRoutes } from './people.ts';
import { siteRoutes } from './sites.ts';
import type { StaffContext } from './staff-context.ts';
import { siteTextRoutes, textRoutes } from './texts.ts';
import { pageRoutes, websiteRoutes } from './website.ts';

const MAX_BODY = 262_144;
const OK = 200;
const LATE = 503;
/** Nobody has this account. It asks for the health check, and can only read. */
const HEALTH_CHECK: Person = { id: 'health', name: 'health', role: 'viewer', access: 0 };

export interface StaffApiDeps {
  identity: Identity;
  staffFor: (person: Person) => Staff;
  /** What the timer should do and does not. */
  lateChores: () => Promise<Chore[]>;
  /** Where the panel is, such as https://panel.example.com. */
  origin: string;
  /** Where visitors get the chat. The panel puts it into the code for a site. */
  chatOrigin: string;
  /** Whether whoever sends this may try again to get in. It stops a flood, and those who guess. */
  mayTry: (request: Request) => Promise<boolean>;
  /** Keeps a note of an error that is not the fault of whoever asked. */
  failed: (error: Error) => void;
}

/** What every request of the panel knows, also when nobody is signed in. */
interface PanelContext {
  Variables: Pick<StaffApiDeps, 'staffFor' | 'chatOrigin'> & { requester: Requester };
}

const onlySignedIn: MiddlewareHandler<PanelContext & StaffContext> = async (context, next) => {
  const { requester, staffFor } = context.var;
  if (!requester.person || !isFor(context.req.raw, requester.person)) {
    return refuse(context, 'sign in');
  }
  context.set('staff', staffFor(requester.person));
  return next();
};

const session = new Hono<PanelContext>().get('/', (context) =>
  context.json(sessionOf(context.var.requester)),
);
const installation = new Hono<PanelContext>().get('/', (context) =>
  context.json({ chatOrigin: context.var.chatOrigin }),
);
const work = new Hono<PanelContext & StaffContext>()
  .use(onlySignedIn)
  .route('/sites', siteRoutes)
  .route('/sites', siteTextRoutes)
  .route('/sites', turnRoutes)
  .route('/sites', websiteRoutes)
  .route('/texts', textRoutes)
  .route('/pages', pageRoutes)
  .route('/conversations', conversationRoutes)
  .route('/traces', traceRoutes)
  .route('/people', peopleRoutes)
  .route('/audit', auditRoutes)
  .route('/backups', backupRoutes)
  .route('/ai', aiRoutes)
  .route('/alerts', alertRoutes)
  .route('/installation', installation);
/** Everybody may ask who they are, so that comes first. */
const all = new Hono<PanelContext>().route('/session', session).route('/', work);
/** What the client of the panel is made from. */
export type StaffApi = typeof all;

function onlyIfMayTry(mayTry: StaffApiDeps['mayTry']): MiddlewareHandler {
  return async (context, next) =>
    (await mayTry(context.req.raw)) ? next() : refuse(context, 'too many tries');
}

export function createStaffApi(deps: StaffApiDeps): Hono {
  const { identity, staffFor, lateChores, origin, chatOrigin, mayTry, failed } = deps;
  const api = new Hono<PanelContext>();
  api.use(
    noLargerThan(MAX_BODY),
    changesOnlyFrom(() => origin),
  );
  // First, so that nobody who tried too often has to stay signed in.
  api.route('/auth/own', identity.own);
  api.use('/auth/*', onlyIfMayTry(mayTry));
  api.route('/auth', identity.entrance);
  api.use(async (context, next) => {
    context.set('requester', await identity.requester(context.req.raw));
    context.set('staffFor', staffFor);
    context.set('chatOrigin', chatOrigin);
    return next();
  });
  api.route('/', all);
  const root = new Hono();
  root.onError(answerErrors(failed));
  root.use(secureHeaders(), neverStored);
  root.get('/health', async (context) => {
    // Any question will do: the point is that the database answers. What it says is not shown.
    await staffFor(HEALTH_CHECK).sites.list();
    return context.json({ ok: true });
  });
  root.get('/health/chores', async (context) => {
    const late = await lateChores();
    return context.json({ ok: late.length === 0, late }, late.length === 0 ? OK : LATE);
  });
  root.route('/api', api);
  return root;
}
