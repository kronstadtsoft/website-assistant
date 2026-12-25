import { describe, expect, it } from 'vitest';
import { isWriting } from '../src/chat/writing.ts';

const LETTER = { key: 'a', ctrlKey: false, metaKey: false };

describe(isWriting, () => {
  it.each([
    ['a letter', LETTER, true],
    ['a letter with an accent', { ...LETTER, key: 'ș' }, true],
    ['the accent before its letter', { ...LETTER, key: 'Dead' }, true],
    ['paste on a Mac', { ...LETTER, key: 'v', metaKey: true }, true],
    ['paste elsewhere', { ...LETTER, key: 'V', ctrlKey: true }, true],
    ['copy', { ...LETTER, key: 'c', metaKey: true }, false],
    ['the space', { ...LETTER, key: ' ' }, false],
    ['an arrow', { ...LETTER, key: 'ArrowDown' }, false],
    ['the tab key', { ...LETTER, key: 'Tab' }, false],
  ])('knows what %s is', (_case, key, isIt) => {
    expect(isWriting(key)).toBe(isIt);
  });
});
