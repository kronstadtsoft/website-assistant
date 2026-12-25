import { describe, expect, it } from 'vitest';
import { countOf, daysOf, monthAfter, roundAbove } from '../src/usage/month.ts';

const DAY = {
  day: '2028-02-29',
  conversations: 3,
  answers: { answered: 5, fallback: 2, small_talk: 1, failed: 1 },
  nanoUsd: 700,
};

describe('a month of use', () => {
  it('has every day of the calendar, with what happened on it', () => {
    const days = daysOf('2028-02', [DAY]);
    expect(days).toHaveLength(29);
    const nothing = { conversations: 0, questions: 0, unanswered: 0, failed: 0, nanoUsd: 0 };
    expect(days[0]).toStrictEqual({ day: '2028-02-01', ...nothing });
    expect(days[28]).toStrictEqual({
      day: '2028-02-29',
      conversations: 3,
      questions: 9,
      unanswered: 2,
      failed: 1,
      nanoUsd: 700,
    });
  });

  it('is counted together', () => {
    const other = { day: '2028-02-01', conversations: 1, answers: { fallback: 1 }, nanoUsd: 300 };
    const all = { conversations: 4, questions: 10, unanswered: 3, failed: 1, nanoUsd: 1000 };
    expect(countOf([other, DAY])).toStrictEqual(all);
  });

  it('has one before it and one after it, also around New Year', () => {
    expect(monthAfter('2026-12', 1)).toBe('2027-01');
    expect(monthAfter('2027-01', -1)).toBe('2026-12');
    expect(monthAfter('2026-08', 1)).toBe('2026-09');
  });
});

describe('the top of the chart', () => {
  it.each([
    [1, 1],
    [2, 2],
    [3, 5],
    [7, 10],
    [10, 10],
    [11, 20],
    [51, 100],
    [2345, 5000],
  ])('for %i is %i', (most, top) => {
    expect(roundAbove(most)).toBe(top);
  });
});
