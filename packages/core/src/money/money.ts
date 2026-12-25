// Money is counted in billionths of a dollar, as whole numbers.
import type { ModelCost } from '../chat/turn.ts';
import type { Person } from '../people/roles.ts';
import { inNanoUsd } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';

/** The most that may be spent. */
export interface Caps {
  month: number;
  day: number;
}

/** Money that is set aside for one answer. It counts as spent until it is settled. */
interface Hold {
  site: string;
  /** Such as 2026-01-31. */
  day: string;
  amount: number;
}

interface Wanted {
  site: string;
  amount: number;
  caps: Caps;
  now: number;
  /**
   * The colleague who tries a question, or null for a visitor. Refused as for every change by staff, so that nobody
   * spends after they lost their access.
   */
  by: Person | null;
}

export interface MoneyStore {
  /** Null when a cap would be passed, and it is noted which one. Two callers can never both take the last cent. */
  hold: (wanted: Wanted) => Promise<Hold | null>;
  /** Counts what the models did, and gives back what was not needed. Once for each hold. */
  settle: (hold: Hold, costs: ModelCost[]) => Promise<void>;
}

export function capsOf({ caps }: SiteSettings): Caps {
  return { month: inNanoUsd(caps.month), day: inNanoUsd(caps.day) };
}

/** The money for one answer. */
export interface Purse {
  /** False when it holds less. Nothing is taken then. */
  take: (nanoUsd: number) => boolean;
  /** Puts back what was not needed. */
  back: (nanoUsd: number) => void;
}

export function createPurse(amount: number): Purse {
  let left = amount;
  return {
    take(nanoUsd) {
      if (nanoUsd > left) {
        return false;
      }
      left -= nanoUsd;
      return true;
    },
    back(nanoUsd) {
      left += nanoUsd;
    },
  };
}
