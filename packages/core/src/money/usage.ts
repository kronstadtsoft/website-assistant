import type { ModelCost } from '../chat/turn.ts';
import type { Outcome } from '../shared/values.ts';

/** One day of a site. It is kept when the conversations of that day are deleted. */
export interface DayOfUse {
  /** Such as 2026-01-31. */
  day: string;
  conversations: number;
  /** How the answers ended. */
  answers: Partial<Record<Outcome, number>>;
  /** What the providers will bill. */
  nanoUsd: number;
}

export interface Use {
  /** The first day on which anything ever happened, or money was spent or held. Null when nothing has. */
  since: string | null;
  /** Whether a visitor has ever begun a conversation. */
  isVisited: boolean;
  /** What counts against the cap of the month. */
  spent: number;
  /** The highest cap that kept the assistant from answering: that of the month, and that of the day asked for. */
  refusedAt: { month: number | null; day: number | null };
  /** The days on which something happened, the oldest first. */
  days: DayOfUse[];
  /** The dearest first. */
  models: ModelCost[];
}

export interface MonthOfUse extends Use {
  /** Such as 2026-01. */
  month: string;
  /** The month that it is now. */
  thisMonth: string;
}

/** The money of one month. */
export interface Spending extends Pick<Use, 'refusedAt'> {
  /** What the providers will bill, without what is only held. */
  nanoUsd: number;
}

export interface EndedQuestion {
  askedAt: number;
  /** Also when it was interrupted. */
  failed: boolean;
}

export interface UsageStore {
  /** In the month of this day. */
  spending: (site: string, day: string) => Promise<Spending>;
  /** At most so many of those that visitors asked in the last 24 hours, the newest first. */
  ended: (site: string, now: number, most: number) => Promise<EndedQuestion[]>;
  /** In the month of this day. */
  inMonth: (site: string, day: string) => Promise<Use>;
}
