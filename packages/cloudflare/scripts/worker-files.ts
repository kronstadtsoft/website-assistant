// What Wrangler reads to put the two Workers online: the settings that `pnpm dev` uses too, with the names, addresses
// and secrets of one installation.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { must } from '@website-assistant/core/must';
import { experimental_readRawConfig as readRawConfig } from 'wrangler';
import type { InstallationSettings } from './installation.ts';
import { limitIdFor, nameFor, resourceName } from './names.ts';
import { configOf } from './wrangler.ts';

export type WorkerName = 'admin' | 'chat';

export interface WorkerFiles {
  /** Of the Worker. */
  name: string;
  config: string;
  secrets: string;
  /** Where Wrangler notes what it did with them. */
  notes: string;
  /** Secrets that are not set. An upload leaves them as they were, so they must be deleted. */
  unset: string[];
}
interface Named {
  name: string;
  databaseId: string;
  settings: InstallationSettings;
}

type Config = ReturnType<typeof readRawConfig>['rawConfig'];

const ONLY_THIS_USER = 0o600;
/** What each Worker is given. Only the panel can open a backup. */
const GIVEN = {
  chat: { address: 'CHAT_ORIGIN', vars: [], secrets: ['SECRETS_KEY'] },
  admin: {
    address: 'ORIGIN',
    vars: ['ORIGIN', 'CHAT_ORIGIN', 'ALERTS_FROM', 'ACCESS_TEAM', 'ACCESS_AUDIENCE'],
    secrets: ['SECRETS_KEY', 'BACKUP_KEY', 'ALERTS_WEBHOOK'],
  },
} as const satisfies Record<WorkerName, object>;

/** All buckets of an installation. The panel's Worker has every one. */
export function bucketsOf(installation: string): string[] {
  const { r2_buckets: buckets = [] } = readRawConfig({ config: configOf('admin') }).rawConfig;
  return buckets.map(({ bucket_name: bucket }) => nameFor(installation, must(bucket)));
}

export function workersOf(installation: string): string[] {
  return (['chat', 'admin'] as const).map((worker) => {
    const { name } = readRawConfig({ config: configOf(worker) }).rawConfig;
    return nameFor(installation, must(name));
  });
}

/** Writes both files of a Worker into the folder. Whoever calls this deletes the folder, because the secrets are in it. */
export async function writeWorkerFiles(
  folder: string,
  worker: WorkerName,
  installation: Named,
): Promise<WorkerFiles> {
  const { settings } = installation;
  const { secrets } = GIVEN[worker];
  const config = configFor(worker, installation);
  const files = {
    name: must(config.name),
    config: path.join(folder, `${worker}.json`),
    secrets: path.join(folder, `${worker}.secrets.json`),
    notes: path.join(folder, `${worker}.notes`),
    unset: secrets.filter((secret) => settings[secret] === ''),
  };
  const set = secrets.filter((secret) => settings[secret] !== '');
  await writeFile(files.config, JSON.stringify(config));
  await writeFile(files.secrets, JSON.stringify(valuesOf(set, settings)), {
    mode: ONLY_THIS_USER,
  });
  // When nothing is uploaded, Wrangler may not write any.
  await writeFile(files.notes, '');
  return files;
}

function configFor(worker: WorkerName, { name, databaseId, settings }: Named): Config {
  const file = configOf(worker);
  const { base, optional } = partsOf(readRawConfig({ config: file }).rawConfig, settings);
  const inFolder = (relative = ''): string => path.resolve(path.dirname(file), relative);
  const { address, vars } = GIVEN[worker];
  return {
    ...base,
    name: nameFor(name, base.name ?? ''),
    main: inFolder(base.main),
    assets: { ...base.assets, directory: inFolder(base.assets?.directory) },
    routes: [{ pattern: new URL(settings[address]).hostname, custom_domain: true }],
    vars: valuesOf(vars, settings),
    d1_databases: (base.d1_databases ?? []).map((database) => ({
      ...database,
      database_name: resourceName(name),
      database_id: databaseId,
      migrations_dir: inFolder('../../migrations'),
    })),
    r2_buckets: (base.r2_buckets ?? []).map((bucket) => ({
      ...bucket,
      bucket_name: nameFor(name, bucket.bucket_name ?? ''),
    })),
    ratelimits: (base.ratelimits ?? []).map((limit) => ({
      ...limit,
      namespace_id: limitIdFor(name, limit.namespace_id),
    })),
    ...optional,
  };
}

/** What every installation has, and what this one wants of the rest. */
function partsOf(
  config: Config,
  settings: InstallationSettings,
): { base: Config; optional: Config } {
  const { $schema: _, ai, browser, send_email: email, ...base } = config;
  return {
    base,
    optional: {
      ...(settings.WORKERS_AI === 'yes' && { ai }),
      ...(browser && settings.BROWSER === 'yes' && { browser }),
      // Without a sender nobody uses it, and an account may not have the Email Service.
      ...(email && settings.ALERTS_FROM !== '' && { send_email: email }),
    },
  };
}

function valuesOf(
  names: readonly (keyof InstallationSettings)[],
  settings: InstallationSettings,
): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, settings[name]]));
}
