// The settings of one installation on Cloudflare. They are in a file on the operator's computer, because Cloudflare
// never shows a key again, and so that an upgrade needs no questions.
import { randomUUID } from 'node:crypto';
import { chmod, link, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { isKey, newKey, originOf } from '@website-assistant/core';
import { z } from 'zod';
import { AdviceError } from './command.ts';

const FOLDER = path.join(import.meta.dirname, '../../../installations');
const ONLY_THIS_USER = 0o600;
/** Between the other parts of the name of a bucket or of a Worker, which can have 63 letters. */
const NAME = /^[a-z](?:[a-z\d-]{0,35}[a-z\d])?$/u;

/** One that Cloudflare can give to a Worker, so without a port. */
const Address = z
  .string()
  .transform(originOf)
  .pipe(z.string().regex(/^https:\/\/[^:]+$/u));
const Key = z.string().refine(isKey);
const Nothing = z.literal('');

/** The names are the ones that the Workers know. A name that nobody knows is refused, because it is a typing mistake. */
const Settings = z
  .strictObject({
    CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
    CHAT_ORIGIN: Address,
    ORIGIN: Address,
    SECRETS_KEY: Key,
    BACKUP_KEY: Key,
    ALERTS_FROM: z.email().or(Nothing).default(''),
    ALERTS_WEBHOOK: z
      .url({ protocol: /^https$/u })
      .or(Nothing)
      .default(''),
    ACCESS_TEAM: Nothing.or(Address).default(''),
    ACCESS_AUDIENCE: z.string().default(''),
    WORKERS_AI: z.enum(['yes', 'no']).default('yes'),
    BROWSER: z.enum(['yes', 'no']).default('yes'),
  })
  .refine(({ ORIGIN, CHAT_ORIGIN }) => ORIGIN !== CHAT_ORIGIN, { path: ['ORIGIN'] })
  .refine((all) => (all.ACCESS_TEAM === '') === (all.ACCESS_AUDIENCE === ''), {
    path: ['ACCESS_AUDIENCE'],
  });
const EXPECTED: Record<keyof InstallationSettings, string> = {
  CLOUDFLARE_ACCOUNT_ID: 'the ID of the Cloudflare account',
  CHAT_ORIGIN: 'the address where visitors get the chat, such as https://chat.example.com',
  ORIGIN:
    'the address of the panel, such as https://panel.example.com, and not the one of the chat',
  SECRETS_KEY: 'the key for the AI keys, as it was made',
  BACKUP_KEY: 'the key for the backups, as it was made',
  ALERTS_FROM: 'an e-mail address, or nothing',
  ALERTS_WEBHOOK: 'an address with https://, or nothing',
  ACCESS_TEAM: 'an address such as https://company.cloudflareaccess.com, or nothing',
  ACCESS_AUDIENCE: 'set together with ACCESS_TEAM, or neither of them',
  WORKERS_AI: 'yes or no',
  BROWSER: 'yes or no',
};

const KNOWN = new Map<unknown, string>(Object.entries(EXPECTED));

export type InstallationSettings = z.output<typeof Settings>;

/** Where the file of an installation is. */
export function settingsFile(name: string): string {
  if (!NAME.test(name)) {
    throw new AdviceError(
      `"${name}" cannot be the name of an installation. Use small letters, digits and hyphens, at most 37. The first one is a letter, and the last one no hyphen.`,
    );
  }
  return path.join(FOLDER, `${name}.env`);
}

/** Null when there is no such file. */
export async function readSettings(file: string): Promise<InstallationSettings | null> {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
    // A copy out of a password manager can be open to everybody on this computer.
    await chmod(file, ONLY_THIS_USER);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
  return parseSettings(text, ` in ${file}`);
}

function parseSettings(text: string, place: string): InstallationSettings {
  const { success, data, error } = Settings.safeParse(parseEnv(text));
  if (success) {
    return data;
  }
  const problems = error.issues.flatMap((issue) =>
    issue.code === 'unrecognized_keys'
      ? issue.keys.map((name) => `line ${lineOf(name, text)}: there is no such setting`)
      : issue.path.map((name) => `${String(name)}: ${KNOWN.get(name) ?? 'missing'}`),
  );
  const lines = [...new Set(problems)].map((problem) => `  ${problem}`);
  throw new AdviceError(`Look at this${place}:\n${lines.join('\n')}`);
}

/** Instead of the name itself, because it can be a key that somebody pasted there. */
function lineOf(name: string, text: string): number {
  const begins = new Set([name, `export ${name}`]);
  const names = text.split('\n').map((line) => line.split('=')[0]?.trim() ?? '');
  return names.findIndex((written) => begins.has(written)) + 1;
}

/** Makes the file with new keys. It never replaces one. */
export async function makeSettings(
  file: string,
  given: { account: string; chat: string; panel: string },
): Promise<InstallationSettings> {
  const text = `# An installation of the website assistant on Cloudflare. After a change here, run "pnpm go-live" again.
# Keep a copy in a safe place, such as a password manager. Cloudflare never shows the two keys again. Without them,
# nobody can open the backups and the AI keys in the database.

CLOUDFLARE_ACCOUNT_ID=${given.account}
# Where visitors get the chat, and where staff work. Passkeys belong to the address of the panel: after it changes, every
# person needs a new link.
CHAT_ORIGIN=${given.chat}
ORIGIN=${given.panel}
SECRETS_KEY="${newKey()}"
BACKUP_KEY="${newKey()}"

# The rest can stay empty. docs/operating.md explains it.
ALERTS_FROM=
ALERTS_WEBHOOK=
ACCESS_TEAM=
ACCESS_AUDIENCE=
WORKERS_AI=yes
BROWSER=yes
`;
  // First of all, so that a wrong address leaves no file.
  const settings = parseSettings(text, '');
  await mkdir(path.dirname(file), { recursive: true });
  const draft = `${file}.${randomUUID()}`;
  try {
    await writeFile(draft, text, { mode: ONLY_THIS_USER });
    // Gives it its name only when it is whole, and only when no other file has that name.
    await link(draft, file);
  } finally {
    await rm(draft, { force: true });
  }
  return settings;
}
