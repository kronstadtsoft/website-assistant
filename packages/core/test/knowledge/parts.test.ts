import { describe, expect, it } from 'vitest';
import { partsOf } from '../../src/knowledge/parts.ts';
import { workOf } from '../../testing/processor.ts';

describe(partsOf, () => {
  it('puts every paragraph under the headings above it', () => {
    const body = `Suntem lângă lac.

## Camping

### Cort

40 lei pe noapte.

Curent: 10 lei.

### Rulotă
70 lei pe noapte.

## Bărci

Doar vara.`;
    expect(partsOf(body)).toStrictEqual([
      { headings: [], paragraphs: ['Suntem lângă lac.'] },
      { headings: ['Camping', 'Cort'], paragraphs: ['40 lei pe noapte.', 'Curent: 10 lei.'] },
      { headings: ['Camping', 'Rulotă'], paragraphs: ['70 lei pe noapte.'] },
      { headings: ['Bărci'], paragraphs: ['Doar vara.'] },
    ]);
  });

  it('keeps the lines of a list, because each says something of its own', () => {
    const body = '- Camera 10:  150 lei\n- Camera 11:\t120 lei\n \n\nMic dejun inclus.';
    expect(partsOf(body)).toStrictEqual([
      {
        headings: [],
        paragraphs: ['- Camera 10: 150 lei\n- Camera 11: 120 lei', 'Mic dejun inclus.'],
      },
    ]);
  });

  it('keeps a heading with nothing below it for itself, because it is all that is said there', () => {
    const body = '## Deschis non-stop\n\n## Contact\n\nLa recepție.\n\n### Interfon\n\n## Parcare';
    expect(partsOf(body)).toStrictEqual([
      { headings: [], paragraphs: ['Deschis non-stop'] },
      { headings: ['Contact'], paragraphs: ['La recepție.'] },
      { headings: ['Contact'], paragraphs: ['Interfon'] },
      { headings: [], paragraphs: ['Parcare'] },
    ]);
  });

  it('begins a new part between two paragraphs before it becomes long', () => {
    const short = 'a'.repeat(700);
    const parts = partsOf(`# Preț\n\n${[short, short, short].join('\n\n')}`);
    expect(parts).toStrictEqual([
      { headings: ['Preț'], paragraphs: [short, short] },
      { headings: ['Preț'], paragraphs: [short] },
    ]);
  });

  it.each([
    ['lines', `${'a. b '.repeat(200).trim()}\n`],
    ['sentences', `${'a b '.repeat(200).trim()}. `],
    ['words', `${'a'.repeat(999)} `],
  ])('cuts a long paragraph between two %s', (_, piece) => {
    const parts = partsOf(piece.repeat(3));
    expect(parts.map(({ paragraphs }) => paragraphs)).toStrictEqual(
      Array.from({ length: 3 }, () => [piece.trim()]),
    );
  });

  it('does not cut near the beginning, where a point often ends a short form', () => {
    const [first, second] = partsOf(`Dr. ${'a'.repeat(1400)} ${'b'.repeat(200)}`);
    expect([first?.paragraphs, second?.paragraphs]).toStrictEqual([
      [`Dr. ${'a'.repeat(1400)}`],
      ['b'.repeat(200)],
    ]);
  });

  it('cuts a word without an end somewhere, and loses nothing of it', () => {
    const word = 'ab'.repeat(2000);
    const pieces = partsOf(word).flatMap(({ paragraphs }) => paragraphs);
    expect(pieces.map(({ length }) => length)).toStrictEqual([1500, 1500, 1000]);
    expect(pieces.join('')).toBe(word);
  });

  it('does not cut a contact, because half of a number looks like none', () => {
    const words = `${'x'.repeat(1494)} 0799 999 999 și altele`;
    expect(partsOf(words).flatMap(({ paragraphs }) => paragraphs)).toStrictEqual([
      'x'.repeat(1494),
      '0799 999 999 și altele',
    ]);
  });

  it('cuts a page of digits in a moment', async () => {
    const digits = '1.8.6.4.'.repeat(12_500);
    const work = await workOf(() => expect(partsOf(digits).length).toBeGreaterThan(50));
    expect(work).toBeLessThan(500);
  });

  it('makes no part for each of thousands of headings', () => {
    expect(partsOf('## Da\n\n'.repeat(16_000)).length).toBeLessThan(1100);
  });

  it('leaves each heading beside its own text, also behind a thousand others', () => {
    const shops = Array.from(
      { length: 1100 },
      (_, index) => `## Magazin ${index}\n\nEtaj ${index}`,
    );
    const parts = partsOf(shops.join('\n\n'));
    expect(parts[999]).toStrictEqual({ headings: ['Magazin 999'], paragraphs: ['Etaj 999'] });
    expect(parts[1000]?.headings).toStrictEqual([]);
    expect(parts[1000]?.paragraphs[0]).toBe('Magazin 1000\nEtaj 1000');
    expect(parts.at(-1)?.paragraphs.at(-1)).toBe('Magazin 1099\nEtaj 1099');
  });

  it('says also there under which headings a text stands', () => {
    const branches = Array.from({ length: 998 }, (_, index) => `## Magazin ${index}\n\nEtaj 1`);
    const parts = partsOf(
      ['# Magazine', ...branches, '## Cluj', '### Program', 'Zilnic'].join('\n\n'),
    );
    expect(parts.at(-1)).toStrictEqual({
      headings: [],
      paragraphs: ['Magazine\nCluj\nProgram\nZilnic'],
    });
  });

  it('takes a very long heading for the paragraph that it is', () => {
    const long = 'Bine ați venit. '.repeat(20).trim();
    expect(partsOf(`# ${long}\n\nCazare`)).toStrictEqual([
      { headings: [], paragraphs: [long, 'Cazare'] },
    ]);
  });

  it('takes a number sign in a line for what it is', () => {
    expect(partsOf('Etaj #2\n#hashtag')).toStrictEqual([
      { headings: [], paragraphs: ['Etaj #2\n#hashtag'] },
    ]);
  });

  it.each(['', ' \n\n\u200B'])('has nothing to say about %j', (body) => {
    expect(partsOf(body)).toStrictEqual([]);
  });
});
