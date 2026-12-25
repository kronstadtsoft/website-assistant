import { workOf } from '@website-assistant/core/testing/processor';
import { describe, expect, it } from 'vitest';
import { diff } from '../src/texts/diff.ts';

const QUICK_MS = 2000;

/** The two texts, put together again from what changed between them. */
function both(before: string, after: string): [string, string] {
  const pieces = diff(before, after);
  const without = (kind: string): string =>
    pieces
      .filter((piece) => piece.kind !== kind)
      .map(({ text }) => text)
      .join('');
  return [without('added'), without('removed')];
}

describe(diff, () => {
  it('marks only the word that changed', () => {
    expect(diff('Revizia costă 150 de lei.', 'Revizia costă 175 de lei.')).toStrictEqual([
      { kind: 'same', text: 'Revizia costă ', at: 0 },
      { kind: 'removed', text: '150', at: 14 },
      { kind: 'added', text: '175', at: 17 },
      { kind: 'same', text: ' de lei.', at: 20 },
    ]);
  });

  it.each([
    ['', ''],
    ['', 'a b'],
    ['a b', ''],
    ['a a a', 'a a'],
    ['a\n\nb c', 'b\n\na c d'],
    ['x '.repeat(900), 'y '.repeat(900)],
  ])('loses nothing of either text (%#)', (before, after) => {
    expect(both(before, after)).toStrictEqual([before, after]);
  });

  it('compares whole lines when there are too many words', () => {
    const before = 'one two\n'.repeat(600);
    const middle = `${before}same line\n${before}`;
    const changed = `${before.replaceAll('two', '2')}same line\n${before.replaceAll('one', '1')}`;
    expect(diff(middle, changed)).toContainEqual(
      expect.objectContaining({ kind: 'same', text: 'same line\n' }),
    );
    expect(both(middle, changed)).toStrictEqual([middle, changed]);
  });

  it('stays small when every one of very many lines is another', () => {
    const lines = (word: string): string =>
      Array.from({ length: 10_000 }, (_, line) => `${word}${line}\n`).join('');
    expect(diff(`start ${lines('a')}`, `start ${lines('b')}`)).toMatchObject([
      { kind: 'same', text: 'start ' },
      { kind: 'removed' },
      { kind: 'added' },
      { kind: 'same', text: '\n' },
    ]);
  });

  it('is quick for the longest text that is allowed', async () => {
    const before = 'cuvânt nou '.repeat(1800);
    const after = before.replaceAll('nou', 'vechi');
    const work = await workOf(() => expect(both(before, after)).toStrictEqual([before, after]));
    expect(work).toBeLessThan(QUICK_MS);
  });
});
