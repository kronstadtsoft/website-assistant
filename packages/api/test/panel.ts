// The panel, as far as our requests go. A test says who is signed in.
import type { Role } from '@website-assistant/core';
import type { Visitor as Guest } from '@website-assistant/core/testing/shop/visitor';
import { visit } from '@website-assistant/core/testing/shop/visitor';
import { Hono } from 'hono';
import { hc } from 'hono/client';
import { createStaffApi, type Requester, type StaffApi, type StaffApiDeps } from '../src/index.ts';

const ORIGIN = 'https://panel.example';

export interface Panel {
  /** A request that our own page could not have sent like this. */
  send: (path: string, init?: RequestInit) => Promise<Response>;
  client: ReturnType<typeof hc<StaffApi>>;
  /** Asks whether the panel works, as a monitor does. */
  health: (of?: string) => Promise<Response>;
  /** Who is signed in. A test can change it. */
  who: Requester;
  /** Somebody who chats on the site, and the shop behind it. */
  guest: Guest;
  /** What went wrong without being the fault of whoever asked. */
  failures: Error[];
}

export async function openPanel(
  role: Role = 'owner',
  changes: Partial<StaffApiDeps> = {},
): Promise<Panel> {
  const guest = await visit();
  const staff = await guest.shop.staffAs(role);
  const who: Requester = { person: staff.person, company: null };
  const failures: Error[] = [];
  const entrance = new Hono();
  entrance.all('/*', (context) => context.text('entrance'));
  const own = new Hono();
  own.all('/*', (context) => context.text('own'));
  const api = createStaffApi({
    identity: {
      requester: async () => who,
      entrance,
      own,
    },
    staffFor: () => staff,
    lateChores: guest.shop.office.chores.late,
    origin: ORIGIN,
    chatOrigin: 'https://chat.example',
    mayTry: async () => true,
    failed: (error) => {
      failures.push(error);
    },
    ...changes,
  });

  async function send(path: string, init: RequestInit = {}): Promise<Response> {
    return api.request(`${ORIGIN}/api${path}`, init);
  }
  const client = hc<StaffApi>(`${ORIGIN}/api`, {
    headers: { origin: ORIGIN },
    fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
      api.fetch(new Request(input, init)),
  });
  const health = async (of = ''): Promise<Response> => api.request(`${ORIGIN}/health${of}`);
  return { send, client, health, who, guest, failures };
}

/** What our own page sends along with a change. */
export const FROM_US = { origin: ORIGIN, 'content-type': 'application/json' };
