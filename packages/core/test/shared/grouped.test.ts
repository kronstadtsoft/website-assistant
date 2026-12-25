import { describe, expect, it } from 'vitest';
import { grouped } from '../../src/shared/grouped.ts';

function lengthOf({ length }: string): number {
  return length;
}

describe(grouped, () => {
  it('keeps neighbours together while they are short enough', () => {
    expect(grouped(['aa', 'b', 'c', 'dd', 'e'], lengthOf, 3)).toStrictEqual([
      ['aa', 'b'],
      ['c', 'dd'],
      ['e'],
    ]);
  });

  it('leaves alone what is too long by itself', () => {
    expect(grouped(['a', 'bbbbb', 'c'], lengthOf, 3)).toStrictEqual([['a'], ['bbbbb'], ['c']]);
    expect(grouped([], lengthOf, 3)).toStrictEqual([]);
  });
});
