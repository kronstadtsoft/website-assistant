import { describe, expect, it } from 'vitest';
import { asPercent, intervalOf, percentile, shareOf } from '../src/share.ts';

describe('a share', () => {
  it('counts', () => {
    expect(shareOf([1, 2, 3], (one) => one > 1)).toStrictEqual({ of: 2, all: 3 });
    expect(asPercent(0.0625)).toBe('6.3%');
  });

  // From the tables of Clopper and Pearson.
  it.each([
    [{ of: 0, all: 10 }, [0, 0.3085]],
    [{ of: 10, all: 10 }, [0.6915, 1]],
    [{ of: 5, all: 10 }, [0.1871, 0.8129]],
    [{ of: 3, all: 218 }, [0.0028, 0.0397]],
  ])('of %o is known only between %o', (share, [low = 0, high = 0]) => {
    const [from, to] = intervalOf(share);
    expect(from).toBeCloseTo(low, 3);
    expect(to).toBeCloseTo(high, 3);
  });

  it('has a value that 95 of 100 do not pass', () => {
    const values = Array.from({ length: 100 }, (_, index) => 100 - index);
    expect(percentile(values, 0.95)).toBe(95);
    expect(percentile([7], 0.95)).toBe(7);
    expect(percentile([], 0.95)).toBeNaN();
  });
});
