// The requests under /api/auth of a panel whose people sign in with passkeys.
import { isFor, refuse, valid } from '@website-assistant/api';
import type { Session } from '@website-assistant/core';
import { type Context, Hono, type MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { Token } from '../link.ts';
import { browserIn } from './browser-name.ts';
import { forgetToken, keepToken } from './cookie.ts';
import type { OwnPasskeys } from './own-passkeys.ts';
import type { SignIn } from './sign-in.ts';
import { MadePasskey, UsedPasskey } from './webauthn.ts';

const CREATED = 201;
const DONE = 204;

export interface PasskeyContext {
  Variables: {
    signIn: SignIn;
    own: OwnPasskeys;
    /** Null when nobody is signed in in this browser. */
    session: Session | null;
  };
}
/** Behind `onlySignedIn`. */
interface OwnContext {
  Variables: PasskeyContext['Variables'] & { mine: Session };
}

/** The session begins with this answer. */
function letIn(context: Context, token: string | null): Response {
  if (token === null) {
    return refuse(context, 'wrong');
  }
  keepToken(context, token);
  return context.body(null, DONE);
}

export const entranceRoutes = new Hono<PasskeyContext>()
  .post('/passkey/options', async (context) => context.json(await context.var.signIn.begin()))
  .post('/passkey', valid('json', z.object({ answer: UsedPasskey })), async (context) => {
    const { answer } = context.req.valid('json');
    return letIn(context, await context.var.signIn.enter(answer, browserIn(context.req.raw)));
  })
  .post('/link', valid('json', z.object({ token: Token })), async (context) => {
    const opened = await context.var.signIn.openLink(context.req.valid('json').token);
    return opened ? context.json(opened) : refuse(context, 'wrong');
  })
  .post(
    '/join',
    valid('json', z.object({ token: Token, answer: MadePasskey })),
    async (context) => {
      const { token, answer } = context.req.valid('json');
      const browser = browserIn(context.req.raw);
      return letIn(context, await context.var.signIn.join(token, answer, browser));
    },
  );

const onlySignedIn: MiddlewareHandler<OwnContext> = async (context, next) => {
  const { session } = context.var;
  if (!session || !isFor(context.req.raw, session.person)) {
    return refuse(context, 'sign in');
  }
  context.set('mine', session);
  return next();
};
const onlyFresh: MiddlewareHandler<OwnContext> = async (context, next) =>
  context.var.own.isFresh(context.var.mine) ? next() : refuse(context, 'sign in again');

const changes = new Hono<OwnContext>()
  .use(onlySignedIn)
  .get('/passkeys', async (context) => {
    const { own, mine } = context.var;
    const passkeys = await own.list(mine);
    return context.json(
      passkeys.map(({ id, name, createdAt }) => ({
        id,
        name,
        createdAt,
        /** Without it, this browser is signed out. */
        isInUse: id === mine.passkey,
      })),
    );
  })
  .delete('/passkeys/:passkey', onlyFresh, async (context) => {
    await context.var.own.remove(context.var.mine, context.req.param('passkey'));
    return context.body(null, DONE);
  })
  .post('/device', onlyFresh, async (context) =>
    context.json(await context.var.own.linkDevice(context.var.mine), CREATED),
  );

export const ownRoutes = new Hono<PasskeyContext>()
  .post('/sign-out', async (context) => {
    const { session, signIn } = context.var;
    if (session) {
      // A page that was left open must not end the session of whoever came after.
      if (!isFor(context.req.raw, session.person)) {
        return refuse(context, 'sign in');
      }
      await signIn.leave(session);
    }
    forgetToken(context);
    return context.body(null, DONE);
  })
  .route('/', changes);

/** What the client of the panel is made from. */
export type PasskeyApi = typeof entranceRoutes;
export type OwnApi = typeof ownRoutes;
