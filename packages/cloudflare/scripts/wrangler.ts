// Runs Wrangler, the command of Cloudflare.
import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import process from 'node:process';
import { text } from 'node:stream/consumers';
import { type Results, refusalIn, type Sql, type Statement } from '@website-assistant/database';
import { z } from 'zod';
import { AdviceError } from './command.ts';
import { resourceName } from './names.ts';

const Output = z.array(z.object({ results: z.array(z.record(z.string(), z.unknown())) }));

/** Where the database is: on this computer, or in a Cloudflare account. */
type Place = LocalPlace | { kind: 'cloudflare'; wrangler: Wrangler; installation: string };
interface LocalPlace {
  kind: 'local';
  folder: string;
}
/** Where `pnpm dev` keeps its data. */
export const LOCAL: LocalPlace = { kind: 'local', folder: inPackage('.local/state') };

export interface Wrangler {
  /** Runs a command that asks nothing, and gives what it printed. */
  run: (...options: string[]) => Promise<string>;
  /**
   * Runs a command in front of the operator, who sees everything and answers what Wrangler asks. What it did, it notes in
   * this file, with a JSON object in each line.
   */
  show: (notes: string, ...options: string[]) => Promise<void>;
}

/** Without an account, Wrangler takes the only one there is. */
export function createWrangler(account: string | null = null): Wrangler {
  const chosen = account === null ? {} : { CLOUDFLARE_ACCOUNT_ID: account };
  return {
    async run(...options) {
      const child = spawn('npx', ['wrangler', ...options], {
        cwd: inPackage(''),
        env: { ...environment(), ...chosen, CI: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const [output, problems] = await Promise.all([
        text(child.stdout),
        text(child.stderr),
        once(child, 'close'),
      ]);
      if (child.exitCode !== 0) {
        const error = new Error(`wrangler failed\n${output}${problems}`);
        throw refusalIn(error) ?? error;
      }
      return output;
    },
    async show(notes, ...options) {
      const child = spawn('npx', ['wrangler', ...options], {
        cwd: inPackage(''),
        // Many tools set a variable that makes Wrangler believe that nobody can answer. Then it does not ask.
        env: { ...environment(), ...chosen, CI: 'false', WRANGLER_OUTPUT_FILE_PATH: notes },
        stdio: 'inherit',
      });
      await once(child, 'close');
      if (child.exitCode !== 0) {
        throw new AdviceError(`"wrangler ${options[0]}" stopped. It says why above.`);
      }
    },
  };
}

export function configOf(worker: 'admin' | 'chat' | 'local'): string {
  return inPackage(`wrangler/${worker}/wrangler.jsonc`);
}

/**
 * Runs both Workers until the process is stopped. They answer on this port, through the Worker `local`: what was sent to
 * `panelPort` goes to the panel, and the rest to the chat.
 */
export function startWorkers(port: number, panelPort: number): ChildProcess {
  const configs = (['local', 'chat', 'admin'] as const).flatMap((name) => ['-c', configOf(name)]);
  // Only the first Worker gets what stands behind `--var`.
  const ports = [
    '--port',
    String(port),
    '--var',
    `PANEL_PORT:${panelPort}`,
    '--inspector-port',
    '0',
  ];
  const quiet = ['--show-interactive-dev-session=false', '--log-level', 'warn'];
  const storage = ['--persist-to', LOCAL.folder];
  return spawn('npx', ['wrangler', 'dev', '--local', ...configs, ...ports, ...storage, ...quiet], {
    cwd: inPackage(''),
    env: { ...environment(), CI: '1' },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
}

/** Makes the tables on this computer. */
export async function applyMigrations({ folder }: LocalPlace): Promise<void> {
  const place = ['--local', '--persist-to', folder];
  await createWrangler().run('d1', 'migrations', 'apply', 'DB', '-c', configOf('admin'), ...place);
}

/**
 * The database through Wrangler, for commands that change a few rows. On this computer, Wrangler gives all statements to
 * D1 as one batch, which is one transaction. For the Cloudflare account it sends them in one request, and Cloudflare
 * says that it runs them as a batch too. `migrations apply` sends the steps in the same way, and promises that one that
 * fails is rolled back.
 */
export function wranglerSql(place: Place): Sql {
  const { run } = place.kind === 'local' ? createWrangler() : place.wrangler;
  const where =
    place.kind === 'local'
      ? ['DB', '-c', configOf('admin'), '--local', '--persist-to', place.folder]
      : [resourceName(place.installation), '--remote'];

  async function execute(statements: Statement[]): Promise<Results> {
    const command = statements.map((statement) => literal(statement)).join(';\n');
    const output = await run('d1', 'execute', ...where, '--json', '--command', command);
    return Output.parse(JSON.parse(output)).map(({ results }) => results);
  }
  return { dialect: 'sqlite', read: execute, write: execute };
}

/** Whatever folder the command was started in. */
function inPackage(file: string): string {
  return path.join(import.meta.dirname, '..', file);
}

function environment(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    WRANGLER_SEND_METRICS: 'false',
    WRANGLER_HIDE_BANNER: 'true',
    // Workers find each other by name in this folder. Usually all projects of a computer share it, and then the panel
    // of one copy of this repository would use the database of another.
    WRANGLER_REGISTRY_PATH: inPackage('.local/registry'),
    // It would win over the name of the Worker in the settings.
    WRANGLER_CI_OVERRIDE_NAME: undefined,
  };
}

/** Wrangler takes only finished text, so the values are written into it. */
function literal(statement: Statement): string {
  return statement.render((index) => literalValue(statement.values[index - 1]));
}

function literalValue(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === 'string') {
    return `'${value.replaceAll("'", "''")}'`;
  }
  throw new TypeError(`${typeof value} cannot be stored`);
}
