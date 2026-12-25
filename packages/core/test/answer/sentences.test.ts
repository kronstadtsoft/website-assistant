import { describe, expect, it } from 'vitest';
import { joined, sentencesOf } from '../../src/answer/sentences.ts';
import { sampleText } from '../../testing/index.ts';
import { readingOf } from '../../testing/reading.ts';

const HOURS = sampleText('De luni.');
const RULE = sampleText('Unu.\n\nDoi.', { textId: 'b', isExact: true });
const OTHER = sampleText('Trei.\u200B\n', { textId: 'c', isExact: true });
/** The contacts are 1, the hours 2, the rule 3 and 4, the other one 5. */
const reading = readingOf([HOURS, RULE, OTHER]);

/** With the numbers of the paragraphs, because the paragraphs hold whole texts. */
function sentencesFrom(
  written: Parameters<typeof sentencesOf>[0],
): { text: string; from: number[]; isExact: boolean }[] {
  return sentencesOf(written, reading).map(({ from, ...sentence }) => ({
    ...sentence,
    from: from.map(({ number }) => number),
  }));
}

describe(sentencesOf, () => {
  it('keeps what does not come from an exact text, with the paragraphs that exist', () => {
    const own = [
      { text: 'Luni.', from: [2, 2, 1.5, -1] },
      { text: ' Sună.\u200B', from: [1] },
      { text: 'Orice.', from: [99] },
      { text: ' \u200B', from: [2] },
      { text: 'Tot.', from: Array.from({ length: 21 }, (_, index) => index) },
      { text: 'Mereu luni.', from: [...Array.from({ length: 30 }, () => 1), 2] },
    ];
    expect(sentencesFrom(own)).toStrictEqual([
      { text: 'Luni.', from: [2], isExact: false },
      { text: 'Sună.', from: [1], isExact: false },
      { text: 'Orice.', from: [], isExact: false },
      // Whoever names everything names nothing.
      { text: 'Tot.', from: [], isExact: false },
      { text: 'Mereu luni.', from: [1, 2], isExact: false },
    ]);
  });

  it('gives every exact text that is named, once, with all its paragraphs', () => {
    const own = [
      { text: 'Doi și trei.', from: [4, 5] },
      { text: 'Unu.', from: [3] },
    ];
    expect(sentencesFrom(own)).toStrictEqual([
      { text: 'Unu.\n\nDoi.', from: [3, 4], isExact: true },
      { text: 'Trei.', from: [5], isExact: true },
    ]);
  });
});

describe(joined, () => {
  const exact = { text: 'Unu.\n\nDoi.', isExact: true };
  const own = { text: 'De luni.', isExact: false };

  it.each([
    [[own, own], 'De luni. De luni.'],
    [[own, exact, own], 'De luni.\n\nUnu.\n\nDoi.\n\nDe luni.'],
    [[exact, exact], 'Unu.\n\nDoi.\n\nUnu.\n\nDoi.'],
  ])('puts a blank line around a text (%#)', (sentences, text) => {
    expect(joined(sentences)).toBe(text);
  });
});
