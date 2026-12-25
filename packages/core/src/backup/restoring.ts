import { z } from 'zod';
import type { Database } from '../database.ts';
import { DAY, dayOf, monthOf } from '../shared/time.ts';
import { inNanoUsd } from '../shared/values.ts';
import type { LostDay } from './backup-store.ts';
import type { Deletions } from './deletions.ts';
import type { Job } from './job-store.ts';
import type { Run } from './run.ts';
import { Part, piecesOf, type Vault } from './vault.ts';

const Restoring = z.strictObject({
  name: z.string(),
  parts: z.array(Part),
  loaded: z.number(),
});
type Restoring = z.infer<typeof Restoring>;

export function newRestoring(name: string, parts: Part[]): string {
  return JSON.stringify({ name, parts, loaded: 0 } satisfies Restoring);
}

/** How far it is. */
export function progressOf({ id, state }: Job): {
  id: string;
  name: string;
  loaded: number;
  pieces: number;
} {
  const { name, parts, loaded } = Restoring.parse(JSON.parse(state));
  return { id, name, loaded, pieces: piecesOf(parts).length };
}

/** Loads the next pieces of a backup. Returns how many steps that were. */
export async function goOnRestoring(
  { backup, jobs, sites }: Pick<Database, 'backup' | 'jobs' | 'sites'>,
  { vault, deletions }: { vault: Vault; deletions: Deletions },
  run: Run,
): Promise<number> {
  const { name, parts, loaded: before } = Restoring.parse(JSON.parse(run.job.state));
  const but = { deleted: await deletions.all(), now: run.now() };
  let loaded = before;
  for (const pieceName of piecesOf(parts).slice(before)) {
    if (!run.mayGoOn(loaded - before)) {
      await jobs.leave(run.id);
      return loaded - before;
    }
    const piece = await vault.piece(name, pieceName);
    loaded += 1;
    const state = JSON.stringify({ name, parts, loaded } satisfies Restoring);
    await backup.load(run.id, { piece, state }, but);
  }
  await backup.endRestore(run.id, await lostDays(sites, Date.parse(name), run.now()));
  return loaded - before + 1;
}

const LONGEST_MONTH = 31;

/**
 * Nobody knows what was spent after the backup. These are the days of this month since then, from today on back. Tomorrow
 * the assistant can answer again, if they leave something of the month.
 */
async function lostDays(
  sites: Pick<Database['sites'], 'list'>,
  began: number,
  now: number,
): Promise<LostDay[]> {
  const { first } = monthOf(dayOf(now));
  const days = Array.from({ length: LONGEST_MONTH }, (_, index) => dayOf(now - index * DAY)).filter(
    (day) => day >= first && day >= dayOf(began),
  );
  const all = await sites.list();
  return all.flatMap(({ id: site, settings: { caps } }) =>
    days.map((day) => ({
      site,
      day,
      caps: { day: inNanoUsd(caps.day), month: inNanoUsd(caps.month) },
    })),
  );
}
