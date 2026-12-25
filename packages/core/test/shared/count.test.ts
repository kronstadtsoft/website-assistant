import { describe, expect, it } from 'vitest';
import { enCount, roCount } from '../../src/shared/count.ts';

describe(roCount, () => {
  it.each([
    [0, '0 texte'],
    [1, 'un text'],
    [2, '2 texte'],
    [19, '19 texte'],
    [20, '20 de texte'],
    [50, '50 de texte'],
    [100, '100 de texte'],
    [101, '101 texte'],
    [119, '119 texte'],
    [120, '120 de texte'],
    [5000, '5.000 de texte'],
  ])('%i: %s', (number, words) => {
    expect(roCount(number, 'un text', 'texte')).toBe(words);
  });
});

describe(enCount, () => {
  it.each([
    [0, '0 texts'],
    [1, 'one text'],
    [2, '2 texts'],
    [5000, '5,000 texts'],
  ])('%i: %s', (number, words) => {
    expect(enCount(number, 'one text', 'texts')).toBe(words);
  });
});
