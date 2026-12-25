import type { Chore } from '../shared/values.ts';

export interface ChoreStore {
  /** Notes that it ended well. The first one that ever does starts the time of all the others too. */
  done: (chore: Chore, now: number) => Promise<void>;
  /** When each of them last ended well. Empty until the timer has run for the first time. */
  last: () => Promise<Partial<Record<Chore, number>>>;
}
