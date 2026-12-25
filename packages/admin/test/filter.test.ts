import { describe, expect, it } from 'vitest';
import { filterIn, startOfDay } from '../src/conversations/filter.ts';

describe('a search in the address', () => {
  it('is taken as it is when it makes sense', () => {
    const filter = {
      result: 'stopped',
      locale: 'ro',
      text: 'program',
      from: '2027-01-01',
      until: '2027-01-31',
    };
    expect(filterIn(filter)).toStrictEqual(filter);
  });

  it('is empty where somebody wrote something else by hand', () => {
    const nothing = {
      result: undefined,
      locale: undefined,
      text: undefined,
      from: undefined,
      until: undefined,
    };
    expect(filterIn({})).toStrictEqual(nothing);
    const wrong = { result: 'x', locale: 3, text: '', from: '2027-13-01', until: '0202-01-01' };
    expect(filterIn(wrong)).toStrictEqual(nothing);
  });

  it('has whole days, also when the clocks change', () => {
    const spring = '2027-03-28';
    expect(startOfDay(spring)).toBe(new Date(2027, 2, 28).getTime());
    expect(startOfDay(spring, 1)).toBe(new Date(2027, 2, 29).getTime());
    expect(startOfDay('2027-12-31', 1)).toBe(new Date(2028, 0, 1).getTime());
  });
});
