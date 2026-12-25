// Sign-in by Cloudflare Access: a company signs its people in with its own service, before they reach the panel.
// Here we check that Access really sent them, and that somebody invited them.
import { type Identity, refuse, valid } from '@website-assistant/api';
import type { Clock, Ids, SignInStore } from '@website-assistant/core';
import { Hono } from 'hono';
import { createRemoteJWKSet, customFetch, type FetchImplementation, jwtVerify } from 'jose';
import { JOSEError, JWKSInvalid, JWKSTimeout } from 'jose/errors';
import { z } from 'zod';
import { isUsed, openedBy, Token } from './link.ts';

const HEADER = 'cf-access-jwt-assertion';
const SIGN_OUT = '/cdn-cgi/access/logout';
const DONE = 204;
/** The keys of Access could not be read, so nothing is known about the ticket. */
const NO_KEYS = new Set([JOSEError.code, JWKSTimeout.code, JWKSInvalid.code]);
/** A program with a service token has no address. */
const Claims = z.object({ email: z.string().toLowerCase().optional() });
const Link = z.object({ token: Token });

export interface AccessDeps {
  /** Such as https://company.cloudflareaccess.com */
  team: string;
  /** The "Application Audience" tag of the panel in Cloudflare Access. */
  audience: string;
  store: Pick<SignInStore, 'byEmail' | 'linked' | 'admit'>;
  clock: Clock;
  ids: Ids;
  fetch: FetchImplementation;
}

interface AccessContext {
  Variables: { admit: (request: Request, token: string) => Promise<Admission> };
}
type Admission = 'admitted' | 'sign in' | 'wrong' | 'another address';

/** Everybody uses their link once, also here. So a link that an owner sends after a reset is the only way back in. */
const accessRoutes = new Hono<AccessContext>().post(
  '/admit',
  valid('json', Link),
  async (context) => {
    const admission = await context.var.admit(context.req.raw, context.req.valid('json').token);
    return admission === 'admitted' ? context.body(null, DONE) : refuse(context, admission);
  },
);
/** What the client of the panel is made from. */
export type AccessApi = typeof accessRoutes;

export function createAccessIdentity(deps: AccessDeps): Identity {
  const { team, audience, store, clock, ids } = deps;
  const url = new URL('/cdn-cgi/access/certs', team);
  const keys = createRemoteJWKSet(url, { [customFetch]: deps.fetch });

  /** Null when Access did not send this request, or sent it for another application. */
  async function emailIn({ headers }: Request): Promise<string | null> {
    try {
      const { payload } = await jwtVerify(headers.get(HEADER) ?? '', keys, {
        issuer: team,
        audience,
        currentDate: new Date(clock.now()),
      });
      return Claims.parse(payload).email ?? null;
    } catch (error) {
      if (error instanceof JOSEError && !NO_KEYS.has(error.code)) {
        return null;
      }
      throw error;
    }
  }

  async function admit(request: Request, token: string): Promise<Admission> {
    const email = await emailIn(request);
    if (email === null) {
      return 'sign in';
    }
    const now = clock.now();
    const link = await openedBy(token, { store, now });
    if (link?.person.email !== email) {
      return link ? 'another address' : 'wrong';
    }
    return (await isUsed(store.admit(link, { id: ids.id(), at: now }))) ? 'admitted' : 'wrong';
  }

  const known = new Hono<AccessContext>().use(async (context, next) => {
    context.set('admit', admit);
    return next();
  });
  known.route('/', accessRoutes);
  const entrance = new Hono();
  entrance.route('/', known);
  return {
    async requester(request) {
      const email = await emailIn(request);
      const person = email === null ? null : await store.byEmail(email);
      return { person, company: { email, signOutAt: SIGN_OUT } };
    },
    entrance,
    // Access itself signs them out.
    own: new Hono(),
  };
}
