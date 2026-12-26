// What somebody can do in the panel once they are signed in.
import type { Person, Staff } from '@website-assistant/core';
import { Hono, type MiddlewareHandler } from 'hono';
import { refuse } from '../shared/refusals.ts';
import { aiRoutes } from './ai.ts';
import { alertRoutes } from './alerts.ts';
import { auditRoutes } from './audit.ts';
import { backupRoutes } from './backups.ts';
import { conversationRoutes, traceRoutes, turnRoutes } from './conversations.ts';
import { isFor, type Requester } from './identity.ts';
import { lookRoutes } from './looks.ts';
import { peopleRoutes } from './people.ts';
import { siteRoutes } from './sites.ts';
import type { StaffContext } from './staff-context.ts';
import { siteTextRoutes, textRoutes } from './texts.ts';
import { pageRoutes, websiteRoutes } from './website.ts';

/** What every request of the panel knows, also when nobody is signed in. */
export interface PanelContext {
  Variables: { requester: Requester; staffFor: (person: Person) => Staff; chatOrigin: string };
}

const onlySignedIn: MiddlewareHandler<PanelContext & StaffContext> = async (context, next) => {
  const { requester, staffFor } = context.var;
  if (!requester.person || !isFor(context.req.raw, requester.person)) {
    return refuse(context, 'sign in');
  }
  context.set('staff', staffFor(requester.person));
  return next();
};

const installation = new Hono<PanelContext>().get('/', (context) =>
  context.json({ chatOrigin: context.var.chatOrigin }),
);
export const work = new Hono<PanelContext & StaffContext>()
  .use(onlySignedIn)
  .route('/sites', siteRoutes)
  .route('/sites', siteTextRoutes)
  .route('/sites', turnRoutes)
  .route('/sites', websiteRoutes)
  .route('/looks', lookRoutes)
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
