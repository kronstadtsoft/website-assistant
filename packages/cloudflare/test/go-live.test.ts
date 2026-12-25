// The command that puts an installation online, on an account that is not there.
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { must } from '@website-assistant/core/must';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goLive, type Tools, type Wish } from '../scripts/go-live.ts';
import type { Wrangler } from '../scripts/wrangler.ts';
import { createFakeAccount, type FakeAccount } from '../testing/account.ts';

const CHAT = 'https://chat.example.com';
const PANEL = 'https://panel.example.com';
const FIRST: Wish = { name: 'website-assistant', chat: CHAT, panel: PANEL, newKeys: false };
const AGAIN: Wish = { name: 'website-assistant', newKeys: false };

describe(goLive, () => {
  let folder: string;
  let cloud: FakeAccount;
  let tools: Tools;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'website-assistant-'));
    cloud = createFakeAccount([{ id: 'one', name: 'Shop' }]);
    tools = {
      file: path.join(folder, 'installations/website-assistant.env'),
      wranglerFor: (account) => cloud.wranglerFor(account),
      build: vi.fn<Tools['build']>(),
      isTerminal: true,
      isOnline: async (address) =>
        [...cloud.workers.values()].some((worker) => worker.address === address),
      wait: vi.fn<Tools['wait']>(),
      say: vi.fn<Tools['say']>(),
    };
  });

  afterEach(async () => rm(folder, { recursive: true }));

  async function keys(): Promise<{ secrets: string | undefined; backups: string | undefined }> {
    const { SECRETS_KEY, BACKUP_KEY } = parseEnv(await readFile(tools.file, 'utf8'));
    return { secrets: SECRETS_KEY, backups: BACKUP_KEY };
  }
  async function change(name: string, value: string): Promise<void> {
    const text = await readFile(tools.file, 'utf8');
    await writeFile(tools.file, text.replace(new RegExp(`^${name}=.*$`, 'mu'), `${name}=${value}`));
  }

  it('makes everything, and gives each Worker only the secrets that it needs', async () => {
    const said = await goLive(FIRST, tools);
    const { secrets, backups } = await keys();
    expect(cloud.databases).toStrictEqual(new Map([['website-assistant', 'eu']]));
    expect(cloud.buckets).toStrictEqual(
      new Map([
        ['website-assistant-deleted', 'eu'],
        ['website-assistant-backups', 'eu'],
      ]),
    );
    expect(cloud.workers.get('website-assistant-chat')).toStrictEqual({
      address: CHAT,
      database: 'id of website-assistant',
      limits: ['7101', '7102', '7103'],
      vars: {},
      secrets: { SECRETS_KEY: secrets },
    });
    expect(cloud.workers.get('website-assistant-admin')).toStrictEqual({
      address: PANEL,
      database: 'id of website-assistant',
      limits: ['7104'],
      vars: {
        ORIGIN: PANEL,
        CHAT_ORIGIN: CHAT,
        ALERTS_FROM: '',
        ACCESS_TEAM: '',
        ACCESS_AUDIENCE: '',
      },
      secrets: { SECRETS_KEY: secrets, BACKUP_KEY: backups },
    });
    expect(said).toContain('pnpm add-owner --name');
    expect(
      said,
    ).toContain(`Keep a copy of this file in a safe place. Nothing else has the two keys in it:
  ${tools.file}`);
  });

  it('keeps the keys in a file that nobody else can read, and does not show them', async () => {
    const said = await goLive(FIRST, tools);
    const { mode } = await stat(tools.file);
    expect((mode % 0o1000).toString(8)).toBe('600');
    const { secrets, backups } = await keys();
    expect([secrets?.length, backups?.length]).toStrictEqual([44, 44]);
    expect(said).not.toContain(secrets);
    expect(said).not.toContain(backups);
    expect(cloud.changes.join('\n')).not.toContain(secrets);
  });

  it('upgrades: the tables first, then the Workers, and nothing else', async () => {
    await goLive(FIRST, tools);
    const before = structuredClone(cloud.workers);
    cloud.changes.length = 0;
    await goLive(AGAIN, tools);
    expect(cloud.changes).toStrictEqual([
      'd1 migrations apply DB --remote -c admin.json',
      'deploy -c chat.json --secrets-file chat.secrets.json',
      'deploy -c admin.json --secrets-file admin.secrets.json',
    ]);
    expect(cloud.workers).toStrictEqual(before);
  });

  it.each([
    'r2 bucket create website-assistant-backups',
    'd1 create',
    'd1 migrations',
    'deploy -c',
  ])('goes on with the same keys after "%s" broke off', async (command) => {
    cloud.breakAt(command);
    await expect(goLive(FIRST, tools)).rejects.toThrow('no connection');
    const before = await keys();
    await goLive(FIRST, tools);
    expect(await keys()).toStrictEqual(before);
    expect(cloud.workers.get('website-assistant-chat')?.secrets).toStrictEqual({
      SECRETS_KEY: before.secrets,
    });
    expect(cloud.workers).toHaveLength(2);
  });

  it('changes nothing when the pages cannot be built', async () => {
    vi.spyOn(tools, 'build').mockRejectedValue(new Error('a mistake'));
    await expect(goLive(FIRST, tools)).rejects.toThrow('a mistake');
    expect(cloud.changes).toStrictEqual([]);
  });

  it('takes a setting away that is empty now, also a secret', async () => {
    await goLive(FIRST, tools);
    await change('ALERTS_WEBHOOK', 'https://hooks.example.com/abc');
    await change('ALERTS_FROM', 'alerts@example.com');
    await goLive(AGAIN, tools);
    expect(cloud.workers.get('website-assistant-admin')).toMatchObject({
      vars: { ALERTS_FROM: 'alerts@example.com' },
      secrets: { ALERTS_WEBHOOK: 'https://hooks.example.com/abc' },
    });
    await change('ALERTS_WEBHOOK', '');
    await goLive(AGAIN, tools);
    expect(cloud.workers.get('website-assistant-admin')?.secrets).not.toHaveProperty(
      'ALERTS_WEBHOOK',
    );
  });

  it('never makes new keys for an installation that is there, unless it is told to', async () => {
    await goLive(FIRST, tools);
    const before = await keys();
    await rm(tools.file);
    await expect(goLive(FIRST, tools)).rejects.toThrow('Put your copy at');
    await expect(readFile(tools.file)).rejects.toThrow('ENOENT');
    cloud.databases.clear();
    // The backups are still there.
    await expect(goLive(FIRST, tools)).rejects.toThrow('Put your copy at');
    cloud.changes.length = 0;
    expect(await goLive({ ...FIRST, newKeys: true }, tools)).toContain('Nothing is online yet.');
    expect(cloud.changes).toStrictEqual([]);
    const after = await keys();
    expect(after).not.toStrictEqual(before);
    await goLive(AGAIN, tools);
    expect(await keys()).toStrictEqual(after);
  });

  it('does not begin where nobody can answer, because Wrangler then takes any address', async () => {
    tools.isTerminal = false;
    await expect(goLive(FIRST, tools)).rejects.toThrow('Run this in a terminal');
    expect(cloud.changes).toStrictEqual([]);
  });

  it('does not go on after a no, although Wrangler ends well', async () => {
    await goLive(FIRST, tools);
    cloud.sayNo();
    await expect(goLive(AGAIN, tools)).rejects.toThrow(
      'The Worker "website-assistant-chat" was not uploaded.',
    );
    expect(cloud.changes.at(-1)).toContain('d1 migrations');
  });

  it('says at once that a bucket was lost, also when the database is gone too', async () => {
    await goLive(FIRST, tools);
    expect(tools.say).not.toHaveBeenCalled();
    cloud.buckets.delete('website-assistant-deleted');
    cloud.databases.clear();
    cloud.breakAt('deploy -c');
    await expect(goLive(AGAIN, tools)).rejects.toThrow('no connection');
    expect(tools.say).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('are made empty now: website-assistant-deleted\n'),
    );
    expect(cloud.buckets.get('website-assistant-deleted')).toBe('eu');
  });

  it.each(['r2 bucket info', 'deployments list'])(
    'does not take silence for an answer to "%s"',
    async (command) => {
      cloud.breakAt(command);
      await expect(goLive(FIRST, tools)).rejects.toThrow('no connection');
      await expect(readFile(tools.file)).rejects.toThrow('ENOENT');
      expect(cloud.changes).toStrictEqual([]);
    },
  );

  it('does not replace a Worker that belongs to something else', async () => {
    await goLive(FIRST, tools);
    await rm(tools.file);
    cloud.databases.clear();
    cloud.buckets.clear();
    await expect(goLive(FIRST, tools)).rejects.toThrow('another name with --installation');
  });

  it('uses no database that may be outside the EU', async () => {
    cloud.databases.set('website-assistant', 'us');
    await expect(goLive(FIRST, tools)).rejects.toThrow('may keep outside the EU');
    expect(cloud.changes).toStrictEqual([]);
  });

  it('says how to sign in', async () => {
    const error = new Error('wrangler failed\n{"loggedIn":false}');
    const run = vi.fn<Wrangler['run']>().mockRejectedValue(error);
    tools.wranglerFor = () => ({ run, show: vi.fn<Wrangler['show']>() });
    await expect(goLive(FIRST, tools)).rejects.toThrow('exec wrangler login');
  });

  it.each([{ panel: 'https://other.example.com' }, { account: 'two' }, { newKeys: true }])(
    'takes no other settings than those in the file: %j',
    async (other) => {
      await goLive(FIRST, tools);
      await expect(goLive({ ...FIRST, ...other }, tools)).rejects.toThrow('Change it in');
    },
  );

  it('knows only the accounts of whoever is signed in', async () => {
    await expect(goLive({ ...FIRST, account: 'two' }, tools)).rejects.toThrow('  one  Shop');
  });

  it('asks which account when there are several', async () => {
    cloud = createFakeAccount([
      { id: 'one', name: 'Shop' },
      { id: 'two', name: 'Other' },
    ]);
    await expect(goLive(FIRST, tools)).rejects.toThrow('--account:\n  one  Shop\n  two  Other');
    await goLive({ ...FIRST, account: 'two' }, tools);
    expect(await readFile(tools.file, 'utf8')).toContain('CLOUDFLARE_ACCOUNT_ID=two\n');
  });

  it('says so when the Workers do not answer', async () => {
    tools.isOnline = async (address) => address === CHAT;
    await expect(goLive(FIRST, tools)).rejects.toThrow(`but ${PANEL} does not answer`);
    expect(tools.wait).toHaveBeenCalledTimes(30);
  });

  it('can have a second installation in the same account', async () => {
    await goLive(FIRST, tools);
    tools.file = path.join(folder, 'installations/staging.env');
    const said = await goLive(
      {
        ...FIRST,
        name: 'staging',
        chat: 'https://c2.example.com',
        panel: 'https://p2.example.com',
      },
      tools,
    );
    expect(new Set(cloud.workers.keys())).toStrictEqual(
      new Set([
        'website-assistant-chat',
        'website-assistant-admin',
        'website-assistant-staging-chat',
        'website-assistant-staging-admin',
      ]),
    );
    const { database, limits } = must(cloud.workers.get('website-assistant-staging-chat'));
    expect(database).toBe('id of website-assistant-staging');
    // Or a visitor of one would use up what a visitor of the other one may ask.
    const [first, ...others] = [...cloud.workers.values()].map((worker) => new Set(worker.limits));
    expect(limits.every((id) => /^\d+$/u.test(id))).toBe(true);
    expect(others.every((ids) => must(first).isDisjointFrom(ids))).toBe(true);
    expect(cloud.buckets.keys()).toContain('website-assistant-staging-backups');
    expect(said).toContain('--installation staging');
  });
});
