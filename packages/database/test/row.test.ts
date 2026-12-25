import { describe, expect, it } from 'vitest';
import { Row } from '../src/row.ts';

describe(Row, () => {
  it('reads whole numbers, also those that PostgreSQL sends as text', () => {
    const row = new Row({ small: -3, large: '1767225600000' });
    expect(row.number('small')).toBe(-3);
    expect(row.number('large')).toBe(1_767_225_600_000);
  });

  it.each([null, '', ' ', '1.5', 'x', 1.5, true, '9007199254740993'])(
    'does not take %j for a number',
    (value) => {
      expect(() => new Row({ amount: value }).number('amount')).toThrow('amount is not a whole');
    },
  );

  it('reads yes and no, and nothing else as one of them', () => {
    const row = new Row({ yes: 1, no: 0, other: 2 });
    expect([row.flag('yes'), row.flag('no')]).toStrictEqual([true, false]);
    expect(() => row.flag('other')).toThrow('other is not yes or no');
  });

  it('says which column is missing, and never what is in one', () => {
    const row = new Row({ name: 5 });
    expect(() => row.text('nome')).toThrow('nome is not a column');
    expect(() => row.text('name')).toThrow(/^name is not text$/u);
  });
});
