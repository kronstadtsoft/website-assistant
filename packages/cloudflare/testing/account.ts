// A Cloudflare account that is not there. It answers Wrangler's commands as Cloudflare does, and remembers what was done.
import { appendFile, readFile } from 'node:fs/promises';
import { z } from 'zod';
import type { Accounts } from '../scripts/account.ts';
import type { Wrangler } from '../scripts/wrangler.ts';

const Config = z.object({
  name: z.string(),
  routes: z.array(z.object({ pattern: z.string() })),
  vars: z.record(z.string(), z.string()),
  d1_databases: z.array(z.object({ database_id: z.string() })),
  ratelimits: z.array(z.object({ namespace_id: z.string() })),
});
const Values = z.record(z.string(), z.string());

interface OnlineWorker {
  address: string;
  database: string | undefined;
  limits: string[];
  vars: Record<string, string>;
  secrets: Record<string, string>;
}

export interface FakeAccount {
  wranglerFor: (account: string | null) => Wrangler;
  /** By name. */
  workers: Map<string, OnlineWorker>;
  /** Where each of them is, by name. */
  databases: Map<string, string>;
  buckets: Map<string, string>;
  /** The commands that changed something, in order. */
  changes: string[];
  /** The next command that begins like this fails, as when the connection is gone. */
  breakAt: (command: string) => void;
  /** The operator does so the next time that Wrangler asks before an upload. */
  sayNo: () => void;
}

/** The value of an option. */
function behind(option: string, options: string[]): string {
  return options[options.indexOf(option) + 1] ?? '';
}

export function createFakeAccount(accounts: Accounts): FakeAccount {
  const workers = new Map<string, OnlineWorker>();
  const databases = new Map<string, string>();
  const buckets = new Map<string, string>();
  const changes: string[] = [];
  let broken: string | null = null;
  let isRefused = false;

  async function deploy(config: string, secrets: string): Promise<void> {
    const worker = Config.parse(JSON.parse(await readFile(config, 'utf8')));
    const given = Values.parse(JSON.parse(await readFile(secrets, 'utf8')));
    workers.set(worker.name, {
      address: `https://${worker.routes.map(({ pattern }) => pattern).join(' ')}`,
      database: worker.d1_databases[0]?.database_id,
      limits: worker.ratelimits.map(({ namespace_id: id }) => id),
      vars: worker.vars,
      // Cloudflare keeps the secrets that an upload does not name.
      secrets: { ...workers.get(worker.name)?.secrets, ...given },
    });
  }

  async function workerIn(options: string[]): Promise<OnlineWorker> {
    const config = await readFile(behind('-c', options), 'utf8');
    const { name } = Config.parse(JSON.parse(config));
    const worker = workers.get(name);
    if (!worker) {
      throw new Error(`no Worker ${name}`);
    }
    return worker;
  }

  /** By their first two words. Each gets what stands behind them. */
  const commands: Record<string, (options: string[]) => Promise<unknown>> = {
    'whoami --json': async () => ({ loggedIn: true, accounts }),
    'd1 list': async () =>
      [...databases].map(([name, jurisdiction]) => ({ name, uuid: `id of ${name}`, jurisdiction })),
    'd1 create': async ([name = '', ...options]) =>
      databases.set(name, behind('--jurisdiction', options)),
    'd1 migrations': async () => null,
    'd1 execute': async () => [{ results: [] }],
    async 'r2 bucket'([verb, name = '', ...options]) {
      const jurisdiction = behind('--jurisdiction', options);
      if (verb === 'info' && buckets.get(name) !== jurisdiction) {
        throw new Error('The specified bucket does not exist. [code: 10006]');
      }
      return buckets.set(name, jurisdiction);
    },
    'deploy -c': async (options) => deploy(options[0] ?? '', behind('--secrets-file', options)),
    async 'deployments list'(options) {
      if (!workers.has(behind('--name', options))) {
        throw new Error('This Worker does not exist on your account. [code: 10007]');
      }
    },
    'secret list': async (options) =>
      Object.keys((await workerIn(options)).secrets).map((name) => ({ name, type: 'secret_text' })),
    async 'secret delete'(options) {
      Reflect.deleteProperty((await workerIn(options)).secrets, options[0] ?? '');
    },
  };
  const readsOnly = /^(?:whoami|d1 list|d1 execute|r2 bucket info|deployments list|secret list)/u;

  async function run(...options: string[]): Promise<string> {
    const line = options.join(' ');
    if (broken !== null && line.startsWith(broken)) {
      broken = null;
      throw new Error('no connection');
    }
    const command = commands[options.slice(0, 2).join(' ')];
    if (!command) {
      throw new Error(`Unknown command: ${line}`);
    }
    const answer = await command(options.slice(2));
    if (!readsOnly.test(line)) {
      changes.push(line.replaceAll(/\S+\//gu, ''));
    }
    return JSON.stringify(answer ?? null);
  }

  /** After a no it ends well too, and notes nothing. */
  async function show(notes: string, ...options: string[]): Promise<void> {
    if (isRefused) {
      isRefused = false;
      return;
    }
    await run(...options);
    const note = { type: 'deploy', version: 1, version_id: 'the newest' };
    await appendFile(notes, `${JSON.stringify(note)}\n`);
  }

  return {
    wranglerFor(account) {
      if (account !== null && !accounts.some(({ id }) => id === account)) {
        throw new Error('Authentication error [code: 10000]');
      }
      return { run, show };
    },
    workers,
    databases,
    buckets,
    changes,
    breakAt(command) {
      broken = command;
    },
    sayNo() {
      isRefused = true;
    },
  };
}
