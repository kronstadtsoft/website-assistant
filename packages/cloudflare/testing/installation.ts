// Both Workers on this computer, with their own empty database. For the tests.
import path from 'node:path';
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import { newKey } from '@website-assistant/core';
import { d1 } from '@website-assistant/database';
import {
  type Ask,
  type Browser,
  join,
  openBrowser,
  tokenIn,
} from '@website-assistant/identity/testing/browser';
import { passkeyDevice } from '@website-assistant/identity/testing/passkey-device';
import { createTestHarness, experimental_readRawConfig as readRawConfig } from 'wrangler';
import { newOwnerLink } from '../scripts/add-owner.ts';
import { configOf } from '../scripts/wrangler.ts';
import type { AiSettings, PanelSettings } from '../src/platform/settings.ts';

/** What is set for each Worker. */
export interface Settings {
  chat: AiSettings;
  admin: PanelSettings;
}

const ORIGIN = 'http://localhost';
/** Any port that is not the one of the panel. */
const CHAT_ORIGIN = 'http://localhost:8080';

/** What the admin Worker has. */
interface Data {
  DB: D1Database;
  DELETED: R2Bucket;
  BACKUPS: R2Bucket;
}

export interface Reply {
  status: number;
  headers: Headers;
  text: string;
  /** Null when the answer is not JSON. */
  json: unknown;
}
interface Sent {
  body?: unknown;
  headers?: Record<string, string>;
}

export interface Installation {
  data: Data;
  /** Where a real browser reaches both Workers. The one at the address of the panel is `admin`. */
  port: number;
  /** The link that the first owner gets from the command. */
  ownerLink: (name: string) => Promise<string>;
  /** A browser where a new owner has just signed in. */
  newOwner: (name: string) => Promise<Browser>;
  /** A browser where nobody has signed in. */
  browser: () => Browser;
  chat: (method: string, path: string, sent?: Sent) => Promise<Reply>;
  /** Any request to the panel, such as from a browser that a test opens itself. */
  panel: Ask;
  /** What the timer does at this time. */
  timer: (cron: string) => Promise<{ outcome: string }>;
  /** What a disaster would leave: the tables, and nothing in them. The buckets are whole. */
  loseDatabase: () => Promise<void>;
  close: () => Promise<void>;
}

/** What a real installation needs. */
export function settings(): Settings {
  // Every call costs a millionth of a dollar.
  const ai = { DEMO_MODEL: '1000', SECRETS_KEY: newKey() };
  // Somebody may well set the address with a slash at the end.
  return { chat: ai, admin: { ...ai, ORIGIN: `${ORIGIN}/`, CHAT_ORIGIN, BACKUP_KEY: newKey() } };
}

export async function startInstallation(vars: Settings = settings()): Promise<Installation> {
  const { ORIGIN: address = '' } = vars.admin;
  const { origin } = new URL(URL.canParse(address) ? address : ORIGIN);
  const server = createTestHarness({
    // The folders of all three are beside each other, so the paths in their settings mean the same from each of them.
    root: path.dirname(configOf('local')),
    workers: [
      { config: configWith('local', { PANEL_PORT: new URL(origin).port }) },
      { config: configWith('chat', { ...vars.chat }) },
      { config: configWith('admin', { ...vars.admin }) },
    ],
  });
  const { url: started } = await server.listen();
  const admin = server.getWorker<Data>('website-assistant-admin');
  await admin.applyD1Migrations('DB');
  const data = await admin.getEnv();

  /** Through the Worker `local`, because only then Cloudflare's files come first, as for a real browser. */
  async function send(request: Request): Promise<Response> {
    const { url, method, headers, body } = request;
    const answer = await server.getWorker('website-assistant-local').fetch(url, {
      method,
      headers: Object.fromEntries(headers),
      body,
      redirect: 'manual',
      ...(body && { duplex: 'half' }),
    });
    return answer as unknown as Response;
  }

  async function ownerLink(name: string): Promise<string> {
    return newOwnerLink({ name, email: `${name}@example.com` }, origin, d1(data.DB));
  }

  return {
    data,
    port: Number(started.port),
    ownerLink,
    browser: () => openBrowser(send, origin),
    async newOwner(name) {
      const owner = openBrowser(send, origin);
      const link = await ownerLink(name);
      await join(owner, tokenIn(link), passkeyDevice(origin));
      return owner;
    },
    async chat(method, where, { body, headers = {} } = {}) {
      const json = body === undefined ? null : JSON.stringify(body);
      const type = json === null ? {} : { 'Content-Type': 'application/json' };
      const init = { method, headers: { Origin: CHAT_ORIGIN, ...type, ...headers }, body: json };
      return replyOf(await send(new Request(`${CHAT_ORIGIN}${where}`, init)));
    },
    panel: send,
    // Through the same Worker as in `pnpm dev`, which passes it on to the panel.
    timer: async (cron) => server.getWorker('website-assistant-local').scheduled({ cron }),
    loseDatabase: async () => emptyTables(data.DB),
    close: async () => server.close(),
  };
}

type Config = ReturnType<typeof readRawConfig>['rawConfig'];

/** Without `ai`, which works only with a Cloudflare account, and without what `pnpm dev` has written on this computer. */
function configWith(worker: Parameters<typeof configOf>[0], vars: Record<string, string>): Config {
  const { ai: _, ...config } = readRawConfig({ config: configOf(worker) }).rawConfig;
  return { ...config, vars };
}

async function replyOf(response: Response): Promise<Reply> {
  const { status, headers } = response;
  const text = await response.text();
  const isJson = headers.get('content-type')?.includes('json') === true;
  return { status, headers, text, json: isJson ? JSON.parse(text) : null };
}

/** Empties every table, as if the database had been deleted and made again. */
async function emptyTables(db: D1Database): Promise<void> {
  const { results } = await db
    .prepare(
      `select name from sqlite_master where type = 'table'
        and name not like 'sqlite%' and name not like '\\_%' escape '\\' and name <> 'd1_migrations'`,
    )
    .all<{ name: string }>();
  await db.batch([
    db.prepare('pragma defer_foreign_keys = on'),
    ...results.map(({ name }) => db.prepare(`delete from "${name}"`)),
  ]);
}
