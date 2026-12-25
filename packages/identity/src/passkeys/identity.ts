import type { Identity } from '@website-assistant/api';
import type { Clock, Ids, Session, SignInStore } from '@website-assistant/core';
import { Hono } from 'hono';
import { tokenIn } from './cookie.ts';
import { createOwnPasskeys } from './own-passkeys.ts';
import { entranceRoutes, ownRoutes, type PasskeyContext } from './routes.ts';
import { createSignIn } from './sign-in.ts';
import { createWebauthn } from './webauthn.ts';

export interface PasskeyDeps {
  store: SignInStore;
  /** Where the panel is. A passkey works only there, so after a move everybody needs a new link. */
  origin: string;
  clock: Clock;
  ids: Ids;
}

/** People sign in here, each with a passkey on their own device. There are no passwords. */
export function createPasskeyIdentity({ origin, ...deps }: PasskeyDeps): Identity {
  const signIn = createSignIn({ ...deps, webauthn: createWebauthn(origin) });
  const ownPasskeys = createOwnPasskeys(deps);

  async function sessionOf(request: Request): Promise<Session | null> {
    const token = tokenIn(request);
    return token === null ? null : signIn.session(token);
  }

  /** What the routes need to know, for those that follow. */
  function knowing(): Hono<PasskeyContext> {
    const known = new Hono<PasskeyContext>();
    known.use(async (context, next) => {
      context.set('signIn', signIn);
      context.set('own', ownPasskeys);
      context.set('session', await sessionOf(context.req.raw));
      return next();
    });
    return known;
  }

  const entrance = new Hono();
  entrance.route('/', knowing().route('/', entranceRoutes));
  const own = new Hono();
  own.route('/', knowing().route('/', ownRoutes));
  return {
    async requester(request) {
      const session = await sessionOf(request);
      return { person: session?.person ?? null, company: null };
    },
    entrance,
    own,
  };
}
