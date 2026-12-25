// The work that nobody asks for. A timer calls it, and every chore can run again without harm.
import type { Alerts } from '../alerts/alerts.ts';
import type { Backups } from '../backup/backups.ts';
import type { Deletions } from '../backup/deletions.ts';
import type { Database } from '../database.ts';
import type { Learner } from '../knowledge/learner.ts';
import { RefusedError } from '../shared/errors.ts';
import type { Ids } from '../shared/secrets.ts';
import type { Clock } from '../shared/time.ts';
import type { Chore } from '../shared/values.ts';
import { Tracer } from '../trace/tracer.ts';
import type { Websites } from '../website/reading.ts';
import { deleteOld } from './delete-old.ts';
import { lateChores } from './late.ts';

export interface Chores {
  /** Leaves a trace when it did something, and also when it failed. */
  run: (chore: Chore) => Promise<void>;
  /** Those that have not ended well for too long. For whoever watches the installation from outside. */
  late: () => Promise<Chore[]>;
}

export interface ChoreDeps {
  database: Database;
  backups: Backups;
  alerts: Alerts;
  websites: Websites;
  /** Null when the search goes by words only. */
  learner: Learner | null;
  deletions: Deletions;
  clock: Clock;
  ids: Ids;
}

export function createChores(deps: ChoreDeps): Chores {
  const { database, clock, ids } = deps;

  /** Returns how much was done. */
  async function run(chore: Chore): Promise<number> {
    const tracer = new Tracer(ids.id(), 'chore', clock);
    let count: number | 'busy';
    try {
      count = await tracer.step(
        chore,
        async () => work(chore, deps),
        (done) => ({ count: done === 'busy' ? 0 : done }),
      );
      // Otherwise another run says how it ended. If that one was interrupted, the chore becomes late.
      if (count !== 'busy') {
        await database.chores.done(chore, clock.now());
      }
    } catch (error) {
      tracer.fail(error);
      // The database may be what failed. The first error says what went wrong.
      await Promise.allSettled([database.traces.save(tracer.end('failed'))]);
      throw error;
    }
    if (count === 'busy' || count === 0) {
      return 0;
    }
    // It is done, also without its trace.
    await Promise.allSettled([database.traces.save(tracer.end('done'))]);
    return count;
  }

  return {
    late: async () => lateChores(database.chores, clock.now()),
    async run(chore) {
      const count = await run(chore);
      if (chore === 'read websites' && count > 0) {
        // So that new pages are found soon. When this fails, its own trace says so, and it has its own time to try again.
        await Promise.allSettled([run('learn texts')]);
      }
    },
  };
}

/** Returns how much was done, or that another run is at it. */
async function work(
  chore: Chore,
  { backups, alerts, websites, learner, ...deps }: ChoreDeps,
): Promise<number | 'busy'> {
  switch (chore) {
    case 'go on with backups': {
      return backups.work();
    }
    case 'read websites': {
      return websites.work();
    }
    case 'learn texts': {
      return learner ? learner.learn() : 0;
    }
    case 'look for trouble': {
      return alerts.work();
    }
    case 'delete what is old': {
      return deleteOld(deps);
    }
    case 'begin a backup': {
      return begin(backups);
    }
  }
}

/** Nothing to do while one is already being made or restored. */
async function begin(backups: Backups): Promise<number> {
  try {
    await backups.request(null);
    return 1;
  } catch (error) {
    if (error instanceof RefusedError) {
      return 0;
    }
    throw error;
  }
}
