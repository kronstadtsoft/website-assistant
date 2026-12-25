import { z } from 'zod';
import type { Database } from '../database.ts';
import { DAY } from '../shared/time.ts';
import type { Run } from './run.ts';
import { Part, type Vault } from './vault.ts';

const KEEP_DAYS = 30;

const Making = z.strictObject({
  name: z.string(),
  /** What was written until now, and with which key. */
  parts: z.array(Part),
  keyHash: z.string().nullable(),
  /** Where to go on. */
  after: z.string().nullable(),
  /** All that is there was read. What is left is to say so in the vault. */
  isRead: z.boolean(),
});
type Making = z.infer<typeof Making>;

export function newMaking(now: number): string {
  return JSON.stringify(beginningAt(now));
}

function beginningAt(now: number): Making {
  const name = new Date(now).toISOString();
  return { name, parts: [], keyHash: null, after: null, isRead: false };
}

/**
 * Half with the old key and half with a new one, nobody could ever read it. Then it begins again under a new name,
 * because a run with the old key may still write to the old one.
 */
function withOneKey(found: Making, keyHash: string, now: number): Making {
  const isSame = [null, keyHash].includes(found.keyHash);
  return isSame ? found : beginningAt(Math.max(now, Date.parse(found.name) + 1));
}

/** Writes the next pieces of a backup. Returns how many steps that were. */
export async function goOnMaking(
  { backup, jobs }: Pick<Database, 'backup' | 'jobs'>,
  vault: Vault,
  run: Run,
): Promise<number> {
  const keyHash = await vault.keyHash();
  const before = withOneKey(Making.parse(JSON.parse(run.job.state)), keyHash, run.now());
  const { name } = before;
  let state = before;
  let pieces = 0;
  while (!state.isRead && run.mayGoOn(pieces)) {
    const { piece, next } = await backup.read(state.after);
    pieces += 1;
    await vault.writePiece(name, { run: run.id, number: pieces }, piece);
    const parts = [...before.parts, { run: run.id, pieces }];
    state = { name, parts, keyHash, after: next, isRead: next === null };
    // Only what is noted here belongs to the backup. A piece that comes too late to be noted harms nobody.
    await jobs.save(run.id, JSON.stringify(state));
  }
  if (!state.isRead) {
    await jobs.leave(run.id);
    return pieces;
  }
  await vault.complete(name, { format: backup.format, parts: state.parts });
  // Only now, and older than this one, so there is always a complete one.
  await vault.clear(Date.parse(name) - KEEP_DAYS * DAY);
  await jobs.end(run.id);
  return pieces + 1;
}
