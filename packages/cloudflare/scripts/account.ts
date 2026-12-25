// What an installation has in a Cloudflare account, through Wrangler.
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { AdviceError } from './command.ts';
import { resourceName } from './names.ts';
import { bucketsOf, type WorkerFiles, workersOf } from './worker-files.ts';
import type { Wrangler } from './wrangler.ts';

const Accounts = z.array(z.object({ id: z.string(), name: z.string() }));
export type Accounts = z.infer<typeof Accounts>;
const SignedIn = z.object({ accounts: Accounts });
const Databases = z.array(
  z.object({ uuid: z.string(), name: z.string(), jurisdiction: z.string().nullish() }),
);
const Secrets = z.array(z.object({ name: z.string() }));
const Upload = z.object({ type: z.literal('deploy'), version_id: z.string() });

/** Personal data stays there, whatever the account does with other things. */
const IN_THE_EU = ['--jurisdiction', 'eu'];
/** What Cloudflare says about something that an account does not have. */
const NO_BUCKET = '[code: 10006]';
const NO_WORKER = '[code: 10007]';

/** The accounts of whoever is signed in. */
export async function accountsOf({ run }: Wrangler): Promise<Accounts> {
  try {
    const { accounts } = SignedIn.parse(JSON.parse(await run('whoami', '--json')));
    return accounts;
  } catch (error) {
    throw error instanceof Error && /"loggedIn":\s*false/u.test(error.message)
      ? new AdviceError(
          'Sign in to Cloudflare first:\n  pnpm --filter @website-assistant/cloudflare exec wrangler login',
        )
      : error;
  }
}

/** What an installation keeps there. */
export interface Storage {
  /** Null when there is no database. */
  databaseId: string | null;
  buckets: { name: string; isThere: boolean }[];
}

export async function storageIn(wrangler: Wrangler, installation: string): Promise<Storage> {
  const name = resourceName(installation);
  const database = await databaseNamed(name, wrangler);
  if (database && database.jurisdiction !== 'eu') {
    throw new AdviceError(
      `The account has a database "${name}" that Cloudflare may keep outside the EU. Rename or delete it, or give the installation another name with --installation.`,
    );
  }
  const buckets: Storage['buckets'] = [];
  for (const bucket of bucketsOf(installation)) {
    const look = ['r2', 'bucket', 'info', bucket, ...IN_THE_EU];
    buckets.push({ name: bucket, isThere: await isFound(wrangler, NO_BUCKET, ...look) });
  }
  return { databaseId: database?.uuid ?? null, buckets };
}

/** The Workers that have the names of this installation. */
export async function workersIn(wrangler: Wrangler, installation: string): Promise<string[]> {
  const workers: string[] = [];
  for (const name of workersOf(installation)) {
    if (await isFound(wrangler, NO_WORKER, 'deployments', 'list', '--name', name, '--json')) {
      workers.push(name);
    }
  }
  return workers;
}

async function databaseNamed(
  wanted: string,
  { run }: Wrangler,
): Promise<z.infer<typeof Databases>[number] | undefined> {
  const databases = Databases.parse(JSON.parse(await run('d1', 'list', '--json')));
  return databases.find(({ name }) => name === wanted);
}

/** Whether the command finds what it looks for. When Cloudflare does not answer, nobody knows that. */
async function isFound({ run }: Wrangler, absent: string, ...look: string[]): Promise<boolean> {
  try {
    await run(...look);
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes(absent)) {
      return false;
    }
    throw error;
  }
}

/** Makes what is missing, and gives the ID of the database. The database is last, so where it is, there was all of it. */
export async function makeStorage(
  wrangler: Wrangler,
  installation: string,
  { databaseId, buckets }: Storage,
): Promise<string> {
  for (const { name } of buckets.filter(({ isThere }) => !isThere)) {
    await wrangler.run('r2', 'bucket', 'create', name, ...IN_THE_EU);
  }
  if (databaseId !== null) {
    return databaseId;
  }
  const name = resourceName(installation);
  await wrangler.run('d1', 'create', name, ...IN_THE_EU);
  const made = await databaseNamed(name, wrangler);
  if (!made) {
    throw new Error(`the database ${name} was made, and it is not in the account`);
  }
  return made.uuid;
}

/** Puts a new version of a Worker online, with all of its settings at once. */
export async function deploy(
  { run, show }: Wrangler,
  { name: worker, config, secrets, notes, unset }: WorkerFiles,
): Promise<void> {
  await show(notes, 'deploy', '-c', config, '--secrets-file', secrets);
  if (!(await isUploaded(notes))) {
    throw new AdviceError(
      `The Worker "${worker}" was not uploaded. Run this again to go on, or give it another address first.`,
    );
  }
  if (unset.length === 0) {
    return;
  }
  const kept = Secrets.parse(JSON.parse(await run('secret', 'list', '-c', config)));
  for (const { name } of kept.filter((secret) => unset.includes(secret.name))) {
    await run('secret', 'delete', name, '-c', config);
  }
}

/** Wrangler also ends well when somebody answered no. Then it notes nothing, or no version. */
async function isUploaded(notes: string): Promise<boolean> {
  const text = await readFile(notes, 'utf8');
  const lines = text.split('\n').filter((line) => line !== '');
  return lines.some((line) => Upload.safeParse(JSON.parse(line)).success);
}
