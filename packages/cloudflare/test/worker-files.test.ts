// The settings that Wrangler gets for an installation. Wrangler itself reads them here, and builds both Workers.
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { newKey } from '@website-assistant/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { experimental_readRawConfig as readRawConfig } from 'wrangler';
import type { InstallationSettings } from '../scripts/installation.ts';
import { type WorkerName, writeWorkerFiles } from '../scripts/worker-files.ts';
import { configOf, createWrangler } from '../scripts/wrangler.ts';

const SETTINGS: InstallationSettings = {
  CLOUDFLARE_ACCOUNT_ID: 'account',
  CHAT_ORIGIN: 'https://chat.example.com',
  ORIGIN: 'https://panel.example.com',
  SECRETS_KEY: newKey(),
  BACKUP_KEY: newKey(),
  ALERTS_FROM: '',
  ALERTS_WEBHOOK: '',
  ACCESS_TEAM: '',
  ACCESS_AUDIENCE: '',
  WORKERS_AI: 'yes',
  BROWSER: 'yes',
};
const WORKERS: WorkerName[] = ['chat', 'admin'];

describe(writeWorkerFiles, () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'website-assistant-'));
  });

  afterEach(async () => rm(folder, { recursive: true }));

  async function configOfWorker(
    worker: WorkerName,
    changes: Partial<InstallationSettings> = {},
  ): Promise<ReturnType<typeof readRawConfig>['rawConfig']> {
    const settings = { ...SETTINGS, ...changes };
    const files = await writeWorkerFiles(folder, worker, {
      name: 'website-assistant',
      databaseId: 'd',
      settings,
    });
    return readRawConfig({ config: files.config }).rawConfig;
  }

  it.each(WORKERS)(
    'gives Wrangler what it needs to build the Worker %s',
    async (worker) => {
      const { config } = await writeWorkerFiles(folder, worker, {
        name: 'shop',
        databaseId: 'd',
        settings: SETTINGS,
      });
      const output = await createWrangler().run('deploy', '--dry-run', '-c', config);
      expect(output).toContain('env.DB (website-assistant-shop)');
      expect(output).toContain('env.DELETED (website-assistant-shop-deleted (eu))');
      expect(output).toContain('env.AI');
      expect(output).toContain('--dry-run: exiting now.');
      expect(output).not.toContain('WARNING');
    },
    60_000,
  );

  it.each(WORKERS)('keeps what is set for the Worker %s in the code', async (worker) => {
    const {
      triggers,
      ratelimits,
      observability,
      workers_dev: other,
    } = await configOfWorker(worker);
    const { rawConfig } = readRawConfig({ config: configOf(worker) });
    expect({ triggers, ratelimits, observability, other }).toStrictEqual({
      triggers: rawConfig.triggers,
      ratelimits: rawConfig.ratelimits,
      observability: { enabled: false },
      other: false,
    });
  });

  it.each([
    ['chat', ['DELETED'], ['/*', '!/assets/*']],
    ['admin', ['DELETED', 'BACKUPS'], ['/api/*', '/health', '/health/*']],
  ] as const)(
    'gives the Worker %s only the buckets that it needs, and one address',
    async (worker, buckets, first) => {
      const config = await configOfWorker(worker);
      expect(config).toMatchObject({
        r2_buckets: buckets.map((binding) => ({ binding })),
        preview_urls: false,
        assets: { run_worker_first: first },
      });
    },
  );

  it('gives only the panel a browser, because only its timer reads websites', async () => {
    expect(await configOfWorker('admin')).toHaveProperty('browser.binding', 'BROWSER');
    expect(await configOfWorker('chat')).not.toHaveProperty('browser');
  });

  it('puts no secret into the settings, and lets nobody else read the file with them', async () => {
    const files = await writeWorkerFiles(folder, 'admin', {
      name: 'shop',
      databaseId: 'd',
      settings: SETTINGS,
    });
    const config = await readFile(files.config, 'utf8');
    expect(config).not.toContain(SETTINGS.SECRETS_KEY);
    expect(config).not.toContain(SETTINGS.BACKUP_KEY);
    const { mode } = await stat(files.secrets);
    expect((mode % 0o1000).toString(8)).toBe('600');
  });

  it('leaves out what the installation does not use', async () => {
    expect(await configOfWorker('admin', { WORKERS_AI: 'no' })).not.toHaveProperty('ai');
    expect(await configOfWorker('admin', { BROWSER: 'no' })).not.toHaveProperty('browser');
    expect(await configOfWorker('admin')).not.toHaveProperty('send_email');
    expect(await configOfWorker('admin', { ALERTS_FROM: 'a@example.com' })).toHaveProperty(
      'send_email',
    );
  });
});
