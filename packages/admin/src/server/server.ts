// The requests of the panel. Their types come from the server itself, so a change there shows up here.
import type { StaffApi } from '@website-assistant/api';
import type { AccessApi, OwnApi, PasskeyApi } from '@website-assistant/identity';
import { hc } from 'hono/client';
import { REPEATABLE, send } from './deadline.ts';

let person: string | null = null;

/**
 * Whom this page works for. It stays the same person until the page is loaded again: somebody else may sign in from
 * another tab, and the server then refuses what this page still sends for the first one.
 */
export function workFor(id: string): void {
  person ??= id;
}

const options = {
  fetch: send,
  headers: (): Record<string, string> => ({
    // Cloudflare Access then answers 401 when its session has ended, not with a page that a program cannot read.
    'X-Requested-With': 'XMLHttpRequest',
    ...(person !== null && { 'X-Person': person }),
  }),
};

export const staff = hc<StaffApi>('/api', options);
/** Whoever is still at the door finds nothing there to look at before they try again. */
const atTheDoor = { ...options, ...REPEATABLE };
export const passkeys = hc<PasskeyApi>('/api/auth', atTheDoor);
/** Signing out, and everybody's own passkeys. */
export const own = hc<OwnApi>('/api/auth/own', options);
/** The same place, when a company signs its people in. */
export const company = hc<AccessApi>('/api/auth', atTheDoor);
