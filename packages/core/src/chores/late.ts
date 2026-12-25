import { MINUTE } from '../shared/time.ts';
import { CHORES, type Chore } from '../shared/values.ts';
import type { ChoreStore } from './chore-store.ts';

/** So many minutes after its last good end something must be wrong. It is much more than the time between two runs. */
const LATE_AFTER: Record<Chore, number> = {
  'go on with backups': 15,
  'read websites': 30,
  'learn texts': 240,
  'look for trouble': 30,
  'delete what is old': 240,
  'begin a backup': 1800,
};

/**
 * Those that have not ended well for too long, whether they fail or the timer does not call them. Before the timer has
 * run for the first time, these are all.
 */
export async function lateChores(store: Pick<ChoreStore, 'last'>, now: number): Promise<Chore[]> {
  const last = await store.last();
  return CHORES.filter((chore) => now - (last[chore] ?? 0) > LATE_AFTER[chore] * MINUTE);
}
