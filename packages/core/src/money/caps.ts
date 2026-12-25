import { inNanoUsd, NANO_PER_USD } from '../shared/values.ts';

const PERIODS = ['month', 'day'] as const;
type Period = (typeof PERIODS)[number];

/** A cap that turned a question away, in dollars as it was then. */
export interface ReachedCap {
  period: Period;
  usd: number;
}

/** Those that still do. One that was raised since then is no longer in the way. `refusedAt` is in billionths of a dollar. */
export function capsInTheWay(
  refusedAt: Record<Period, number | null>,
  caps: Record<Period, number>,
): ReachedCap[] {
  return PERIODS.flatMap((period) => {
    const refused = refusedAt[period];
    return refused === null || refused < inNanoUsd(caps[period])
      ? []
      : { period, usd: refused / NANO_PER_USD };
  });
}
