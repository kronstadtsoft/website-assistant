import { type Chore, DAY, HOUR, MINUTE } from '@website-assistant/core';

const TWO_MINUTES = 2;
const FEW_MINUTES = 5;

export interface Slot {
  /** As in the settings of the panel's Worker. A free account has only five. */
  cron: string;
  /** The same in milliseconds, for a computer without a timer of its own. */
  every: number;
  /** What is done then, all at the same time. */
  chores: Chore[];
}

export const SCHEDULE: Slot[] = [
  { cron: '* * * * *', every: MINUTE, chores: ['go on with backups'] },
  { cron: '*/2 * * * *', every: TWO_MINUTES * MINUTE, chores: ['read websites'] },
  { cron: '*/5 * * * *', every: FEW_MINUTES * MINUTE, chores: ['look for trouble'] },
  { cron: '7 * * * *', every: HOUR, chores: ['delete what is old', 'learn texts'] },
  { cron: '23 2 * * *', every: DAY, chores: ['begin a backup'] },
];
