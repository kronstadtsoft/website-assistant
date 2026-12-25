// One run of the timer at a job. It ends long before anybody else can take the job.
import type { Clock } from '../shared/time.ts';
import { MINUTE } from '../shared/time.ts';
import type { Job } from './job-store.ts';

/** After this time a run begins no new piece. */
const RUN = MINUTE;
/** So that a run fits into what a platform allows for one call. */
const PIECES_PER_RUN = 50;

export interface Run {
  id: string;
  job: Job;
  now: () => number;
  /** The first piece is always possible, so that even a very slow run gets a little further. */
  mayGoOn: (done: number) => boolean;
}

export function newRun(
  id: string,
  job: Job,
  { clock, began }: { clock: Clock; began: number },
): Run {
  return {
    id,
    job,
    now: () => clock.now(),
    mayGoOn: (done) => done === 0 || (done < PIECES_PER_RUN && clock.now() < began + RUN),
  };
}
