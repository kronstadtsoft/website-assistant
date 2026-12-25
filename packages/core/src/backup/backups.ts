// Backups and restores are made piece by piece, a few in every run, so that they fit into the limits of any platform
// and go on after an interruption.
import type { Act } from '../audit/audit.ts';
import type { Database } from '../database.ts';
import { RefusedError } from '../shared/errors.ts';
import { LEASE } from '../shared/lease.ts';
import type { Ids } from '../shared/secrets.ts';
import type { Clock } from '../shared/time.ts';
import { NotValidError } from '../shared/valid.ts';
import type { Deletions } from './deletions.ts';
import { goOnMaking, newMaking } from './making.ts';
import { goOnRestoring, newRestoring, progressOf } from './restoring.ts';
import { newRun, type Run } from './run.ts';
import type { Vault } from './vault.ts';

export interface BackupState {
  /** The newest first. */
  complete: { name: string; at: number }[];
  making: boolean;
  restoring: { id: string; name: string; loaded: number; pieces: number } | null;
}

export interface Backups {
  state: () => Promise<BackupState>;
  /** Asks for a backup. It is made in the next runs of the timer, and then those that are too old are deleted. */
  request: (by: Act | null) => Promise<void>;
  restore: (act: Act, name: string) => Promise<void>;
  /** The restore with this `id`, so that nobody stops one that began later. */
  giveUp: (act: Act, id: string) => Promise<void>;
  /** Goes on with what was asked for. Returns how many steps were done, or that another run is at it. */
  work: () => Promise<number | 'busy'>;
}

export interface BackupDeps {
  database: Pick<Database, 'backup' | 'jobs' | 'sites'>;
  vault: Vault;
  deletions: Deletions;
  clock: Clock;
  ids: Ids;
}

export function createBackups(deps: BackupDeps): Backups {
  const { database, vault, clock, ids } = deps;
  const { backup, jobs } = database;
  return {
    async state() {
      const [names, job] = await Promise.all([vault.list(), jobs.current()]);
      return {
        complete: names.toReversed().map((name) => ({ name, at: Date.parse(name) })),
        making: job?.name === 'backup',
        restoring: job?.name === 'restore' ? progressOf(job) : null,
      };
    },
    async request(by) {
      await backup.begin(by, { id: ids.id(), state: newMaking(clock.now()) });
    },
    async restore(act, name) {
      const { format, parts } = await vault.contents(name);
      if (format > backup.format) {
        throw new NotValidError([{ path: 'name', message: 'a newer version made this backup' }]);
      }
      await backup.beginRestore(act, { id: ids.id(), state: newRestoring(name, parts) });
    },
    giveUp: backup.giveUp,
    async work() {
      const began = clock.now();
      const id = ids.id();
      const job = await jobs.take(id, began, began + LEASE);
      return job === null || job === 'busy'
        ? (job ?? 0)
        : unlessLost(async () => goOn(deps, newRun(id, job, { clock, began })));
    },
  };
}

async function goOn({ database, vault, deletions }: BackupDeps, run: Run): Promise<number> {
  switch (run.job.name) {
    case 'backup': {
      return goOnMaking(database, vault, run);
    }
    case 'restore': {
      return goOnRestoring(database, { vault, deletions }, run);
    }
  }
}

/** A run that has lost its job has changed nothing since then, so there is nothing to repair or to report. */
async function unlessLost(work: () => Promise<number>): Promise<number | 'busy'> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof RefusedError && error.reason === 'changed') {
      return 'busy';
    }
    throw error;
  }
}
