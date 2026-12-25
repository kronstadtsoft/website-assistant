/** What takes more than one run of the timer. An installation has one at a time. */
export interface Job {
  /** Tells it from the one before. */
  id: string;
  name: JobName;
  /** What it remembers between two runs. */
  state: string;
}
export type JobName = 'backup' | 'restore';

/**
 * A run of the timer takes the job, and then only this run can change it. All that it does is refused as 'changed'
 * when it does not have the job any more: another run took it after `until`, or a person gave it up.
 */
export interface JobStore {
  /** For looking at it only. */
  current: () => Promise<Job | null>;
  /** Null when there is no job, and 'busy' when another run has it. Nobody else gets it until `until`. */
  take: (run: string, now: number, until: number) => Promise<Job | 'busy' | null>;
  save: (run: string, state: string) => Promise<void>;
  /** The next run can go on at once. */
  leave: (run: string) => Promise<void>;
  end: (run: string) => Promise<void>;
}
