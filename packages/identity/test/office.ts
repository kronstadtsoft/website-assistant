// A panel with one owner who has not signed in yet.
import { createStaffApi, type Identity } from '@website-assistant/api';
import {
  addOwner,
  type Clock,
  createBackOffice,
  type Database,
  type Ids,
  systemIds,
} from '@website-assistant/core';
import { type TestClock, testParts } from '@website-assistant/core/testing';
import { createDatabase } from '@website-assistant/database';
import { memoryDatabase } from '@website-assistant/database/testing';
import { type Browser, openBrowser } from '../testing/browser.ts';

export const ORIGIN = 'https://panel.example';

export interface Office {
  database: Database;
  clock: TestClock;
  failures: Error[];
  /** The token in the link of the owner. */
  ownerToken: string;
  browser: (name?: string) => Browser;
}

export async function openOffice(
  identityFor: (parts: { database: Database; clock: Clock; ids: Ids }) => Identity,
): Promise<Office> {
  const database = createDatabase(await memoryDatabase(), 'w');
  const parts = { ...testParts(database), ids: systemIds };
  const { clock } = parts;
  const { staffFor, chores } = createBackOffice(parts);
  const failures: Error[] = [];
  const api = createStaffApi({
    identity: identityFor(parts),
    staffFor,
    lateChores: chores.late,
    origin: ORIGIN,
    chatOrigin: 'https://chat.example.com',
    mayTry: async () => true,
    failed: (error) => {
      failures.push(error);
    },
  });
  const owner = { name: 'Ana', email: 'ana@example.com' };
  return {
    database,
    clock,
    failures,
    ownerToken: await addOwner({ ...parts, ...database }, owner),
    browser(name = 'Firefox/146.0 (Windows)') {
      const browser = openBrowser(async (request) => api.fetch(request), ORIGIN);
      browser.headers.set('user-agent', name);
      return browser;
    },
  };
}
