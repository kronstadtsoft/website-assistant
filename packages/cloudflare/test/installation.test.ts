// The file with the settings of an installation, which people change by hand.
import { chmod, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeSettings, readSettings, settingsFile } from '../scripts/installation.ts';
import { resourceName } from '../scripts/names.ts';

const GIVEN = {
  account: 'one',
  chat: 'https://chat.example.com/',
  panel: 'https://panel.example.com/start',
};

describe('the settings of an installation', () => {
  let folder: string;
  let file: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'website-assistant-'));
    file = path.join(folder, 'shop.env');
  });

  afterEach(async () => rm(folder, { recursive: true }));

  it('are read as they were written, with addresses as browsers send them', async () => {
    const made = await makeSettings(file, GIVEN);
    expect(made).toMatchObject({
      CHAT_ORIGIN: 'https://chat.example.com',
      ORIGIN: 'https://panel.example.com',
      WORKERS_AI: 'yes',
      BROWSER: 'yes',
    });
    expect(await readSettings(file)).toStrictEqual(made);
  });

  it('are null when there is no file', async () => {
    expect(await readSettings(file)).toBeNull();
  });

  it.each([
    { name: 'CHAT_ORIGIN', given: { ...GIVEN, chat: 'http://chat.example.com' } },
    { name: 'CHAT_ORIGIN', given: { ...GIVEN, chat: 'https://chat.example.com:8443' } },
    { name: 'CHAT_ORIGIN', given: { ...GIVEN, chat: 'chat.example.com' } },
    { name: 'ORIGIN', given: { ...GIVEN, panel: GIVEN.chat } },
  ])('refuse $given.chat with $given.panel, and leave no file', async ({ name, given }) => {
    await expect(makeSettings(file, given)).rejects.toThrow(`  ${name}: the address`);
    expect(await readSettings(file)).toBeNull();
  });

  it.each([
    { line: 'ALERT_FROM=a@example.com', says: 'line 20: there is no such setting' },
    { line: 'RETS_KEY=x', says: 'line 20: there is no such setting' },
    { line: 'ALERTS_FROM=nobody', says: 'ALERTS_FROM: an e-mail address, or nothing' },
    { line: 'ALERTS_WEBHOOK=http://hooks.example.com', says: 'ALERTS_WEBHOOK: an address with' },
    { line: 'ACCESS_TEAM=https://x.cloudflareaccess.com', says: 'ACCESS_AUDIENCE: set together' },
    { line: 'SECRETS_KEY=short', says: 'SECRETS_KEY: the key for the AI keys' },
    { line: 'WORKERS_AI=maybe', says: 'WORKERS_AI: yes or no' },
  ])('say what is wrong with $line', async ({ line, says }) => {
    await makeSettings(file, GIVEN);
    await writeFile(file, `${await readFile(file, 'utf8')}${line}\n`);
    await expect(readSettings(file)).rejects.toThrow(says);
    await expect(readSettings(file)).rejects.toThrow(file);
  });

  it('say only where it is what may be a key', async () => {
    await makeSettings(file, GIVEN);
    await writeFile(file, `${await readFile(file, 'utf8')}export  aVerySecretKey=\n`);
    const reading = readSettings(file);
    await expect(reading).rejects.toThrow('line 20: there is no such setting');
    await expect(reading).rejects.not.toThrow('aVerySecretKey');
  });

  it('are never replaced', async () => {
    const made = await makeSettings(file, GIVEN);
    await expect(makeSettings(file, GIVEN)).rejects.toThrow('EEXIST');
    expect(await readSettings(file)).toStrictEqual(made);
    expect(await readdir(folder)).toStrictEqual(['shop.env']);
  });

  it('are closed to others again when a copy came back open', async () => {
    await makeSettings(file, GIVEN);
    await chmod(file, 0o644);
    await readSettings(file);
    expect(((await stat(file)).mode % 0o1000).toString(8)).toBe('600');
  });

  it('can have a name so long that Cloudflare still takes the one of the bucket', () => {
    const longest = 'a'.repeat(37);
    expect(settingsFile(longest)).toContain(longest);
    expect(`${resourceName(longest)}-backups`).toHaveLength(63);
  });

  it.each(['../shop', 'Shop', '-shop', 'shop-', '', 'a'.repeat(38)])(
    'cannot be named %j',
    (name) => {
      expect(() => settingsFile(name)).toThrow('cannot be the name of an installation');
    },
  );
});
