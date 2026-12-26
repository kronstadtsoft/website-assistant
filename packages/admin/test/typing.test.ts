import { describe, expect, it } from 'vitest';
import {
  afterSaving,
  afterTyping,
  clashIn,
  shownOf,
  type Typing,
  withTheirs,
} from '../src/settings/typing.ts';

interface Form {
  name: string;
  color: string;
  lines: string[];
}
const FIRST: Form = { name: 'Shop', color: 'red', lines: ['a'] };
const START: Typing<Form> = { base: FIRST, form: FIRST };

describe('a form that a colleague may save meanwhile', () => {
  it('shows what the colleague saved in every field that nobody here has touched', () => {
    const mine = afterTyping(START, FIRST, { name: 'My shop' });
    const latest = { ...FIRST, color: 'blue', lines: ['b'] };
    expect(shownOf(mine, latest)).toStrictEqual({ name: 'My shop', color: 'blue', lines: ['b'] });
    expect(clashIn(mine, latest)).toStrictEqual([]);
  });

  it('is a clash only when both changed the same field, and not to the same', () => {
    const mine = afterTyping(START, FIRST, { name: 'My shop', color: 'blue' });
    expect(clashIn(mine, { ...FIRST, name: 'Their shop', color: 'blue' })).toStrictEqual(['name']);
  });

  it('is no clash with what the server gives back in another order', () => {
    const base = { font: { name: 'Lin Sans', bold: null } };
    const form = { font: { name: 'Lin', bold: null } };
    const latest = { font: { bold: null, name: 'Lin' } };
    expect(clashIn({ base, form }, latest)).toStrictEqual([]);
  });

  it('is no clash when somebody types on after they have seen the new value', () => {
    const latest = { ...FIRST, name: 'Their shop' };
    const mine = afterTyping(START, latest, { name: 'Their shop, and mine' });
    expect(clashIn(mine, latest)).toStrictEqual([]);
    expect(shownOf(mine, latest).name).toBe('Their shop, and mine');
  });

  it('stays a clash while somebody types on in it', () => {
    const latest = { ...FIRST, name: 'Their shop' };
    const mine = afterTyping(START, FIRST, { name: 'My shop' });
    const more = afterTyping(mine, latest, { name: 'My shop, and more' });
    expect(clashIn(more, latest)).toStrictEqual(['name']);
  });

  it('has nothing left to save once it is saved, except what was typed meanwhile', () => {
    const latest = { ...FIRST, color: 'blue' };
    const mine = afterTyping(START, FIRST, { name: 'My shop' });
    const sent = shownOf(mine, latest);
    expect(shownOf(afterSaving(mine, mine, sent), { ...sent, color: 'green' })).toStrictEqual({
      ...FIRST,
      name: 'My shop',
      color: 'green',
    });
    const more = afterTyping(mine, FIRST, { name: 'My shop, and more' });
    const saved = afterSaving(more, mine, sent);
    expect(shownOf(saved, sent)).toStrictEqual({ ...sent, name: 'My shop, and more' });
    expect(clashIn(saved, sent)).toStrictEqual([]);
  });

  it('can end with the values of the colleague, and keeps the rest of what was typed', () => {
    const latest = { ...FIRST, name: 'Their shop' };
    const mine = afterTyping(START, FIRST, { name: 'My shop', lines: ['mine'] });
    const ended = withTheirs(mine, latest);
    expect(clashIn(ended, latest)).toStrictEqual([]);
    expect(shownOf(ended, latest)).toStrictEqual({ ...latest, lines: ['mine'] });
  });
});
