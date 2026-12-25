// What a real installation keeps as secrets of its Workers. On this computer they are in files that only its user can
// read. Each Worker has its own, as on Cloudflare, so that one cannot count on what only the other one has.
import { appendFile, open } from 'node:fs/promises';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { newKey } from '@website-assistant/core';
import type { Addresses } from './servers.ts';

const ONLY_THIS_USER = 0o600;
/** Nothing works without these, so an empty one counts as missing. */
const NEEDED = new Set(['SECRETS_KEY', 'BACKUP_KEY', 'ORIGIN', 'CHAT_ORIGIN']);

/**
 * Adds what is missing, and touches nothing that is there: what is already encrypted depends on the keys, and the rest
 * was written by somebody. `folder` has a folder for each Worker, where Wrangler reads the file by itself.
 */
export async function writeLocalSettings(
  folder: string,
  { panel, chat: visitors }: Pick<Addresses, 'panel' | 'chat'>,
): Promise<void> {
  const admin = path.join(folder, 'admin', '.dev.vars');
  const chat = path.join(folder, 'chat', '.dev.vars');
  const before = [parseEnv(await textOf(admin)), parseEnv(await textOf(chat))];
  const keys = before.map(({ SECRETS_KEY = '' }) => SECRETS_KEY).filter((key) => key !== '');
  const [SECRETS_KEY = newKey(), other = SECRETS_KEY] = keys;
  if (other !== SECRETS_KEY) {
    throw new Error(`SECRETS_KEY must be the same in ${admin} and ${chat}`);
  }
  // Calls to the demo model are free.
  const ai = { SECRETS_KEY, DEMO_MODEL: '0' };
  await addMissing(chat, ai);
  await addMissing(admin, {
    ...ai,
    ORIGIN: panel,
    CHAT_ORIGIN: visitors,
    BACKUP_KEY: newKey(),
  });
}

/** Only at the end of the file, so that an interruption cannot take away what is there. */
async function addMissing(file: string, wanted: Record<string, string>): Promise<void> {
  const text = await textOf(file);
  const before = parseEnv(text);
  const lines = Object.entries(wanted)
    .filter(([name]) => before[name] === undefined || (before[name] === '' && NEEDED.has(name)))
    .map(([name, value]) => `${name}="${value}"\n`);
  const start = text === '' || text.endsWith('\n') ? '' : '\n';
  await appendFile(file, lines.length > 0 ? `${start}${lines.join('')}` : '');
}

/**
 * Makes the file when there is none, and lets nobody else read one that somebody made. Any other problem ends here, so
 * that keys never count as missing by mistake.
 */
async function textOf(file: string): Promise<string> {
  const handle = await open(file, 'a+', ONLY_THIS_USER);
  try {
    await handle.chmod(ONLY_THIS_USER);
    return await handle.readFile('utf8');
  } finally {
    await handle.close();
  }
}
