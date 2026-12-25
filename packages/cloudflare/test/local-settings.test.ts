// The files where `pnpm dev` keeps the secrets of the Workers on this computer.
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { writeLocalSettings } from '../local/settings.ts';

const PLACES = { panel: 'http://localhost:4402', chat: 'http://localhost:4401' };

describe(writeLocalSettings, () => {
  let folder: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'website-assistant-'));
    await Promise.all([mkdir(path.join(folder, 'admin')), mkdir(path.join(folder, 'chat'))]);
  });

  afterEach(async () => rm(folder, { recursive: true }));

  function fileOf(worker: 'admin' | 'chat'): string {
    return path.join(folder, worker, '.dev.vars');
  }
  async function textOf(worker: 'admin' | 'chat'): Promise<string> {
    return readFile(fileOf(worker), 'utf8');
  }

  it('gives each Worker what it needs, and the same key for the secrets', async () => {
    await writeLocalSettings(folder, PLACES);
    const admin = parseEnv(await textOf('admin'));
    const chat = parseEnv(await textOf('chat'));
    expect({ ...chat }).toStrictEqual({ SECRETS_KEY: admin['SECRETS_KEY'], DEMO_MODEL: '0' });
    expect(admin).toMatchObject({
      ...chat,
      ORIGIN: PLACES.panel,
      CHAT_ORIGIN: PLACES.chat,
    });
    expect(admin['BACKUP_KEY']).toHaveLength(44);
    expect(admin['SECRETS_KEY']).toHaveLength(44);
    const { mode } = await stat(fileOf('admin'));
    expect((mode % 0o1000).toString(8)).toBe('600');
  });

  it('changes nothing at the next start', async () => {
    await writeLocalSettings(folder, PLACES);
    const before = [await textOf('admin'), await textOf('chat')];
    await writeLocalSettings(folder, PLACES);
    expect([await textOf('admin'), await textOf('chat')]).toStrictEqual(before);
  });

  it('keeps every line that somebody wrote, and adds only what is missing', async () => {
    const mine =
      '# mine\nACCESS_TEAM=https://x.example\nORIGIN="https://tunnel.example"\nDEMO_MODEL=';
    await writeFile(fileOf('admin'), `${mine}\nBACKUP_KEY=""`);
    await writeFile(fileOf('chat'), 'SECRETS_KEY=old');
    await writeLocalSettings(folder, PLACES);
    const admin = await textOf('admin');
    expect(admin.startsWith(`${mine}\nBACKUP_KEY=""\n`)).toBe(true);
    const { BACKUP_KEY, ...others } = parseEnv(admin);
    expect(BACKUP_KEY).toHaveLength(44);
    expect(others).toStrictEqual({
      ACCESS_TEAM: 'https://x.example',
      ORIGIN: 'https://tunnel.example',
      CHAT_ORIGIN: PLACES.chat,
      DEMO_MODEL: '',
      SECRETS_KEY: 'old',
    });
    expect(await textOf('chat')).toBe('SECRETS_KEY=old\nDEMO_MODEL="0"\n');
  });

  it('lets nobody else read a file that was there before', async () => {
    await writeFile(fileOf('chat'), 'SECRETS_KEY=old\n', { mode: 0o644 });
    await writeLocalSettings(folder, PLACES);
    const { mode } = await stat(fileOf('chat'));
    expect((mode % 0o1000).toString(8)).toBe('600');
  });

  it('stops when the Workers have different keys, and does not choose one', async () => {
    await writeFile(fileOf('admin'), 'SECRETS_KEY=one\n');
    await writeFile(fileOf('chat'), 'SECRETS_KEY=two\n');
    await expect(writeLocalSettings(folder, PLACES)).rejects.toThrow('must be the same');
    expect([await textOf('admin'), await textOf('chat')]).toStrictEqual([
      'SECRETS_KEY=one\n',
      'SECRETS_KEY=two\n',
    ]);
  });
});
