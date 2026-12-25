// Puts an installation on Cloudflare, or upgrades the one that is there:
//   pnpm go-live --chat https://chat.example.com --panel https://panel.example.com
// After the first time, `pnpm go-live` is enough. It can be repeated after any interruption.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { originOf } from '@website-assistant/core';
import {
  type Accounts,
  accountsOf,
  deploy,
  makeStorage,
  type Storage,
  storageIn,
  workersIn,
} from './account.ts';
import { build } from './build.ts';
import { AdviceError, runCommand, toItsEnd } from './command.ts';
import {
  type InstallationSettings,
  makeSettings,
  readSettings,
  settingsFile,
} from './installation.ts';
import { DEFAULT_NAME, optionFor } from './names.ts';
import { LOOK, type Look, untilOnline } from './online.ts';
import { peopleIn } from './people.ts';
import { writeWorkerFiles } from './worker-files.ts';
import { createWrangler, type Wrangler, wranglerSql } from './wrangler.ts';

export interface Wish {
  name: string;
  /** Only for the first time. */
  chat?: string | undefined;
  panel?: string | undefined;
  account?: string | undefined;
  /** The keys of an installation that is there are lost. */
  newKeys: boolean;
}

/** What the command uses, so that a test can be without Cloudflare. */
export interface Tools extends Look {
  /** The file with the settings. */
  file: string;
  wranglerFor: (account: string | null) => Wrangler;
  build: () => Promise<void>;
  /** Whether somebody can answer what Wrangler asks. */
  isTerminal: boolean;
  /** Shows something at once, and not only at the end. */
  say: (words: string) => void;
}

export async function goLive(wish: Wish, tools: Tools): Promise<string> {
  if (!tools.isTerminal) {
    // It would give the Worker an address that is used for something else, such as the company's website, without asking.
    throw new AdviceError('Run this in a terminal, where you can answer what Wrangler asks.');
  }
  const accounts = await accountsOf(tools.wranglerFor(null));
  const settings =
    (await settingsThere(wish, tools)) ?? (await firstSettings(wish, tools, accounts));
  if (wish.newKeys) {
    return `Nothing is online yet. ${tools.file} has new keys, and nothing else of what was in the old file. Fill in the rest, such as Cloudflare Access, then run "pnpm go-live${optionFor(wish.name)}" again.`;
  }
  await tools.build();
  const wrangler = tools.wranglerFor(settings.CLOUDFLARE_ACCOUNT_ID);
  await toItsEnd(async () => putOnline(wish.name, settings, wrangler, tools.say));
  const { CHAT_ORIGIN: chat, ORIGIN: panel } = settings;
  await untilOnline([chat, panel], tools);

  const sql = wranglerSql({ kind: 'cloudflare', wrangler, installation: wish.name });
  const members = await peopleIn(sql).list();
  return [
    `The installation is online.\n\nPanel:  ${panel}\nChat:   ${chat}`,
    ...(members.length === 0 ? firstSteps(wish.name, tools.file) : []),
    `Let a monitor outside Cloudflare ask these every minute:
  ${chat}/health
  ${panel}/health
  ${panel}/health/chores`,
  ].join('\n\n');
}

function firstSteps(name: string, file: string): string[] {
  return [
    `Keep a copy of this file in a safe place. Nothing else has the two keys in it:\n  ${file}`,
    `Make the first owner:\n  pnpm add-owner --name "Ana Pop" --email ana@example.com${optionFor(name)}`,
  ];
}

/** Of an installation that was begun before. The first command can be repeated as it was. */
async function settingsThere(wish: Wish, { file }: Tools): Promise<InstallationSettings | null> {
  const settings = await readSettings(file);
  if (settings === null) {
    return null;
  }
  const { chat, panel, account } = wish;
  const isSame =
    (chat === undefined || originOf(chat) === settings.CHAT_ORIGIN) &&
    (panel === undefined || originOf(panel) === settings.ORIGIN) &&
    (account === undefined || account === settings.CLOUDFLARE_ACCOUNT_ID);
  if (!isSame || wish.newKeys) {
    throw new AdviceError(`This installation is there already. Change it in ${file}.`);
  }
  return settings;
}

async function firstSettings(
  { name, chat, panel, account, newKeys }: Wish,
  { file, wranglerFor }: Tools,
  accounts: Accounts,
): Promise<InstallationSettings> {
  if (chat === undefined || panel === undefined) {
    throw new AdviceError(
      `There is no ${file}. For a new installation, give two addresses of a domain that is in your Cloudflare account:
  pnpm go-live --chat https://chat.example.com --panel https://panel.example.com`,
    );
  }
  const chosen = chosenFrom(accounts, account);
  if (!newKeys) {
    await refuseIfThere(wranglerFor(chosen), name, file);
  }
  return makeSettings(file, { account: chosen, chat, panel });
}

async function refuseIfThere(wrangler: Wrangler, name: string, file: string): Promise<void> {
  if (isInUse(await storageIn(wrangler, name))) {
    throw new AdviceError(
      `The account already has an installation "${name}", and its keys are in a file that is not here. Put your copy at ${file}.
If it is lost, use --new-keys. Then nobody can open the older backups, and the AI keys must be added again.`,
    );
  }
  const workers = await workersIn(wrangler, name);
  if (workers.length > 0) {
    throw new AdviceError(
      `The account already has something else with the name ${workers.join(' and ')}, which would be replaced. Give this installation another name with --installation.`,
    );
  }
}

function isInUse({ databaseId, buckets }: Storage): boolean {
  return databaseId !== null || buckets.some(({ isThere }) => isThere);
}

/** The only one, when nobody said which. */
function chosenFrom(accounts: Accounts, wanted: string | undefined): string {
  const [account, ...others] = accounts.filter(({ id }) => wanted === undefined || id === wanted);
  if (!account || others.length > 0) {
    const list = accounts.map(({ id, name }) => `  ${id}  ${name}`).join('\n');
    throw new AdviceError(`Choose the Cloudflare account with --account:\n${list}`);
  }
  return account.id;
}

async function putOnline(
  name: string,
  settings: InstallationSettings,
  wrangler: Wrangler,
  say: Tools['say'],
): Promise<void> {
  const before = await storageIn(wrangler, name);
  const missing = before.buckets.filter(({ isThere }) => !isThere);
  if (isInUse(before) && missing.length > 0) {
    // At once, because after an interruption they are there again, and nobody would know.
    say(
      `These buckets are not there, and are made empty now: ${missing.map((bucket) => bucket.name).join(', ')}
If this installation was in use, read "When a bucket is lost" in docs/operating.md.`,
    );
  }
  const databaseId = await makeStorage(wrangler, name, before);
  const folder = await mkdtemp(path.join(tmpdir(), 'website-assistant-'));
  try {
    const installation = { name, databaseId, settings };
    const chat = await writeWorkerFiles(folder, 'chat', installation);
    const admin = await writeWorkerFiles(folder, 'admin', installation);
    // The old Workers go on for a moment with the new tables. Every step of the database allows that.
    await wrangler.run('d1', 'migrations', 'apply', 'DB', '--remote', '-c', admin.config);
    await deploy(wrangler, chat);
    await deploy(wrangler, admin);
  } finally {
    await rm(folder, { recursive: true });
  }
}

async function main(): Promise<string> {
  const text = { type: 'string' } as const;
  const { values } = parseArgs({
    options: {
      installation: { type: 'string', default: DEFAULT_NAME },
      chat: text,
      panel: text,
      account: text,
      'new-keys': { type: 'boolean', default: false },
    },
  });
  const { installation: name, 'new-keys': newKeys, ...given } = values;
  return goLive(
    { name, newKeys, ...given },
    {
      file: settingsFile(name),
      wranglerFor: createWrangler,
      build,
      isTerminal: process.stdin.isTTY && process.stdout.isTTY,
      say(words) {
        console.log(`\n${words}\n`);
      },
      ...LOOK,
    },
  );
}

if (import.meta.main) {
  await runCommand(main);
}
