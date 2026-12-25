import { describe, expect, it } from 'vitest';
import { byWords } from '../../src/knowledge/by-words.ts';
import type { Passage } from '../../src/knowledge/passages.ts';
import { sampleText } from '../../testing/index.ts';

function passage(paragraph: string, ...above: string[]): Passage {
  return { text: sampleText(''), parts: [{ path: [], above, paragraphs: [paragraph] }] };
}

/** What comes first for each question. */
function found(passages: Passage[], ...questions: string[]): string[][] {
  return byWords(questions, passages).map((order) =>
    order.map(({ parts }) => parts[0]?.paragraphs[0] ?? ''),
  );
}

describe(byWords, () => {
  it('puts first what shares the rare words, whatever their endings and accents', () => {
    const passages = [
      passage('Camere cu balcon'),
      passage('Camera cu șemineu'),
      passage('Piscină'),
    ];
    expect(found(passages, 'camerele cu semineul')).toStrictEqual([
      ['Camera cu șemineu', 'Camere cu balcon'],
    ]);
  });

  it('counts a heading more than what stands below', () => {
    const passages = [passage('Parcare la 100 m', 'Contact'), passage('Gratuit', 'Parcare')];
    expect(found(passages, 'parcare?')).toStrictEqual([['Gratuit', 'Parcare la 100 m']]);
  });

  it('takes every sign of a number or a code, and also a single digit', () => {
    const passages = [
      passage('Camera 5'),
      passage('Camera 6'),
      passage('Cod 150001'),
      passage('Cod 150002'),
    ];
    expect(found(passages, 'cea cu 5', '150002')).toStrictEqual([['Camera 5'], ['Cod 150002']]);
  });

  it('answers several questions at once, each with its own order', () => {
    const passages = [passage('Livrare'), passage('Retur')];
    expect(found(passages, 'livrare', 'retur', 'retur și livrare')).toStrictEqual([
      ['Livrare'],
      ['Retur'],
      ['Livrare', 'Retur'],
    ]);
  });

  it('finds nothing for words that are in every text, or that are in none', () => {
    const passages = [passage('Unde este ce vreau')];
    expect(found(passages, 'ce este?', '???', 'xyz')).toStrictEqual([[], [], []]);
    expect(found([], 'livrare')).toStrictEqual([[]]);
  });
});
