// What staff reach, and the timer. Cloudflare serves the files of the panel itself, so only its requests come here.
import type { D1Database, R2Bucket, RateLimit, SendEmail } from '@cloudflare/workers-types';
import { createStaffApi, type Identity } from '@website-assistant/api';
import {
  allDone,
  type BackOffice,
  type Chore,
  createBackOffice,
  type Database,
  systemClock,
  systemIds,
} from '@website-assistant/core';
import { createAccessIdentity, createPasskeyIdentity } from '@website-assistant/identity';
import { createWebReader } from '@website-assistant/website';
import { type AiEnv, aiFrom } from '../platform/ai.ts';
import { type BrowserRun, openPageWith } from '../platform/browser.ts';
import { isWithin, networkOf } from '../platform/limits.ts';
import { notifiersFrom } from '../platform/notifiers.ts';
import { r2 } from '../platform/r2.ts';
import { SCHEDULE } from '../platform/schedule.ts';
import { openShared, serve } from '../platform/serve.ts';
import {
  namedError,
  needed,
  neededKey,
  neededOrigin,
  type PanelSettings,
} from '../platform/settings.ts';

interface Env extends PanelSettings, AiEnv {
  DB: D1Database;
  DELETED: R2Bucket;
  BACKUPS: R2Bucket;
  PER_SIGN_IN: RateLimit;
  EMAIL: SendEmail;
  /** Without it, pages that write their text only in the browser have none. */
  BROWSER?: BrowserRun;
}

const system = { clock: systemClock, ids: systemIds };

function openOffice(env: Env, database: Database): BackOffice {
  const { BROWSER: browser } = env;
  return createBackOffice({
    ...system,
    database,
    panel: neededOrigin('ORIGIN', env),
    ...aiFrom(env, database),
    files: { backups: r2(env.BACKUPS), deleted: r2(env.DELETED) },
    backupKey: neededKey('BACKUP_KEY', env),
    notifiers: notifiersFrom(env),
    reader: createWebReader(
      async (url, options) => fetch(url, options),
      browser && openPageWith(browser, async (ms) => scheduler.wait(ms)),
    ),
  });
}

function identityFor(env: Env, store: Database['signIn']): Identity {
  const { ACCESS_TEAM = '', ACCESS_AUDIENCE = '' } = env;
  // One of the two says what was meant. Without the other nothing works, instead of a panel that Access does not guard.
  if (ACCESS_TEAM !== '' || ACCESS_AUDIENCE !== '') {
    return createAccessIdentity({
      ...system,
      store,
      team: neededOrigin('ACCESS_TEAM', env),
      audience: needed('ACCESS_AUDIENCE', env),
      fetch: async (url, options) => fetch(url, options),
    });
  }
  return createPasskeyIdentity({ ...system, store, origin: neededOrigin('ORIGIN', env) });
}

const answer = serve<Env>('panel', (env, { database, failed }) => {
  const { staffFor, chores } = openOffice(env, database);
  return createStaffApi({
    identity: identityFor(env, database.signIn),
    staffFor,
    lateChores: chores.late,
    origin: neededOrigin('ORIGIN', env),
    chatOrigin: neededOrigin('CHAT_ORIGIN', env),
    mayTry: async (request) => isWithin(env.PER_SIGN_IN, networkOf(request)),
    failed,
  });
});

function choresAt(cron: string): Chore[] {
  const slot = SCHEDULE.find((one) => one.cron === cron);
  if (!slot) {
    throw namedError('no chore at this time');
  }
  return slot.chores;
}

export default {
  fetch: answer,

  async scheduled({ cron }, env) {
    const { database, failed } = openShared('timer', env);
    let office: BackOffice;
    let due: Chore[];
    try {
      office = openOffice(env, database);
      due = choresAt(cron);
    } catch (error) {
      failed(error);
      throw error;
    }
    // From here on, a chore leaves its own trace. One that fails does not stop the other.
    await allDone(due.map(async (chore) => office.chores.run(chore)));
  },
} satisfies ExportedHandler<Env>;
