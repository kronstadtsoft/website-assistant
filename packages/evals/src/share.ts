// So many of so many, and what chance allows with this many.
export interface Share {
  of: number;
  all: number;
}

export function shareOf<T>(items: T[], isOne: (item: T) => boolean): Share {
  return { of: items.filter((item) => isOne(item)).length, all: items.length };
}

const PERCENT = 100;

export function asPercent(share: number): string {
  return `${(share * PERCENT).toFixed(1)}%`;
}

/** On each side of the interval. Together they leave 95%. */
const OUTSIDE = 0.025;
/** Each one halves the distance to the true value. */
const HALVINGS = 50;

/** Between which shares the true one lies, with 95% certainty (Clopper-Pearson). */
export function intervalOf({ of, all }: Share): [low: number, high: number] {
  return [
    of === 0 ? 0 : halved((share) => 1 - atMost({ of: of - 1, all }, share) < OUTSIDE),
    of === all ? 1 : halved((share) => atMost({ of, all }, share) > OUTSIDE),
  ];
}

/** Where `isBelow` changes from true to false. */
function halved(isBelow: (share: number) => boolean): number {
  let [low, high] = [0, 1];
  for (let time = 0; time < HALVINGS; time += 1) {
    const middle = (low + high) / 2;
    [low, high] = isBelow(middle) ? [middle, high] : [low, middle];
  }
  return low;
}

/** How probable it is to get no more than `of`, when each one has this chance. */
function atMost({ of, all }: Share, chance: number): number {
  let one = all * Math.log1p(-chance);
  let sum = Math.exp(one);
  for (let count = 1; count <= of; count += 1) {
    one += Math.log((all - count + 1) / count) + Math.log(chance) - Math.log1p(-chance);
    sum += Math.exp(one);
  }
  return sum;
}

/** The value that so large a part of all do not pass. Without values there is none, and that is good enough for nothing. */
export function percentile(values: number[], part: number): number {
  const sorted = values.toSorted((one, other) => one - other);
  return sorted[Math.max(0, Math.ceil(part * sorted.length) - 1)] ?? Number.NaN;
}
