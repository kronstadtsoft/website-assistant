import type { Refused as RefusedChange } from '@website-assistant/core';
import type { Context, TypedResponse } from 'hono';

/** What a request can be refused with, and the status of the answer. The panel has a sentence for each of them. */
export const REFUSALS = {
  'bad request': 400,
  'not valid': 400,
  'sign in': 401,
  /** For what somebody can do only soon after they have signed in. */
  'sign in again': 401,
  /** A link, or a passkey, that lets nobody in. */
  wrong: 401,
  'not allowed': 403,
  /** The link is for somebody with another address. */
  'another address': 403,
  'not found': 404,
  changed: 409,
  taken: 409,
  restoring: 409,
  'too large': 413,
  'too many tries': 429,
  unavailable: 503,
} as const satisfies Record<RefusedChange, number> & Record<string, number>;
export type Refusal = keyof typeof REFUSALS;

type Refused = Response & TypedResponse<{ error: Refusal }, (typeof REFUSALS)[Refusal], 'json'>;

export function refuse(context: Context, refusal: Refusal): Refused {
  return context.json({ error: refusal }, REFUSALS[refusal]);
}
