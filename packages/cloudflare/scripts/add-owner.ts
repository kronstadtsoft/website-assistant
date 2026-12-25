// Makes an owner and prints their link: the first one, or a new one when no owner can sign in any more.
//   pnpm add-owner --name "Ana Pop" --email ana@example.com
// With --local it is for `pnpm dev`.
import { parseArgs } from 'node:util';
import {
  addOwner,
  invitationLink,
  NotValidError,
  RefusedError,
  systemClock,
  systemIds,
} from '@website-assistant/core';
import type { Sql } from '@website-assistant/database';
import { LOCAL_ADDRESSES } from '../local/servers.ts';
import { AdviceError, runCommand } from './command.ts';
import { readSettings, settingsFile } from './installation.ts';
import { DEFAULT_NAME } from './names.ts';
import { peopleIn } from './people.ts';
import { createWrangler, LOCAL, wranglerSql } from './wrangler.ts';

export interface Owner {
  name: string;
  email: string;
}

export async function newOwnerLink(owner: Owner, panel: string, sql: Sql): Promise<string> {
  return invitationLink(
    panel,
    await addOwner({ people: peopleIn(sql), clock: systemClock, ids: systemIds }, owner),
  );
}

/** The address of the panel, and the database behind it. */
async function placeOf(installation: string): Promise<{ panel: string; sql: Sql }> {
  const file = settingsFile(installation);
  const settings = await readSettings(file);
  if (settings === null) {
    throw new AdviceError(
      `There is no ${file}. Copy it from where you keep it, or use --local for the one of "pnpm dev".`,
    );
  }
  const wrangler = createWrangler(settings.CLOUDFLARE_ACCOUNT_ID);
  const sql = wranglerSql({ kind: 'cloudflare', wrangler, installation });
  return { panel: settings.ORIGIN, sql };
}

async function main(): Promise<string> {
  const text = { type: 'string', default: '' } as const;
  const { values } = parseArgs({
    options: {
      name: text,
      email: text,
      installation: { type: 'string', default: DEFAULT_NAME },
      local: { type: 'boolean', default: false },
    },
  });
  const { name, email, installation, local } = values;
  const { panel, sql } = local
    ? { panel: LOCAL_ADDRESSES.panel, sql: wranglerSql(LOCAL) }
    : await placeOf(installation);
  try {
    const link = await newOwnerLink({ name, email }, panel, sql);
    return `Open this link within one day. It works once:\n${link}`;
  } catch (error) {
    throw adviceFor(error);
  }
}

/** What to do about it, as far as we know. */
function adviceFor(error: unknown): unknown {
  if (error instanceof NotValidError) {
    const wrong = new Set(error.issues.map(({ path }) => `--${path}`));
    return new AdviceError(
      `Look at ${[...wrong].join(' and ')}. An owner needs --name and --email.`,
    );
  }
  if (error instanceof RefusedError) {
    return new AdviceError(
      error.reason === 'taken'
        ? 'Somebody already has this e-mail address. Use another one, then reset the old account in the panel.'
        : `The database refused it: ${error.reason}.`,
    );
  }
  return error;
}

if (import.meta.main) {
  await runCommand(main);
}
