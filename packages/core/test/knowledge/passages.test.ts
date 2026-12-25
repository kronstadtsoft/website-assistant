import { describe, expect, it } from 'vitest';
import { asRead, CUT, cut } from '../../src/knowledge/passages.ts';
import { sampleText } from '../../testing/index.ts';

function read(body: string, title = 'T'): string[] {
  return cut(sampleText(body, { title })).passages.map((passage) => asRead(passage));
}

describe('the passages of a text', () => {
  it('hold what is short together, each heading once and with its level', () => {
    const body = '# Camping\n\n## Cort\n\n40 lei\n\n## Rulotă\n\n70 lei\n\n# Bărci\n\nVara';
    expect(read(body)).toStrictEqual([
      '# T\n## Camping\n### Cort\n40 lei\n### Rulotă\n70 lei\n## Bărci\nVara',
    ]);
  });

  it('say of every part what it is about', () => {
    const { passages } = cut(sampleText('Unu\n\n## Cort\n\n40 lei', { title: 'Camping' }));
    expect(passages).toMatchObject([
      {
        parts: [
          { path: ['Camping'], above: ['# Camping'], paragraphs: ['Unu'] },
          { path: ['Camping', 'Cort'], above: ['## Cort'], paragraphs: ['40 lei'] },
        ],
      },
    ]);
  });

  it('read a heading again when the text comes back to it', () => {
    // Nothing stands below the last heading, so it is a paragraph of the first one.
    const body = '# Contact\n\n## Recepție\n\nParter\n\n## Deschis non-stop';
    expect(read(body)).toStrictEqual([
      '# T\n## Contact\n### Recepție\nParter\n## Contact\nDeschis non-stop',
    ]);
  });

  it('are not much longer than what is about one thing, with what stands above', () => {
    const [long, short] = ['a'.repeat(900), 'b'.repeat(400)];
    const body = `# Unu\n\n${long}\n\n# Doi\n\n${short}\n\n# Trei\n\n${short}`;
    const above = `# T\n## Doi\n${short}\n## Trei\n${short}`;
    expect(read(body)).toStrictEqual([`# T\n## Unu\n${long}`, above]);
    const title = 'c'.repeat(300);
    expect(read(body, title)).toHaveLength(3);
  });

  it('are few, also when a page has a thousand small things', () => {
    const body = Array.from({ length: 2000 }, (_, index) => `# ${index}\nx`).join('\n');
    expect(read(body).length).toBeLessThan(30);
  });

  it('have no empty heading for a text without a title', () => {
    expect(read('Unu', '')).toStrictEqual(['Unu']);
    expect(read('## Doi\n\nUnu', ' \u200B'.trim())).toStrictEqual(['# Doi\nUnu']);
  });

  // The vectors of old passages are of no use for new ones. When this test has to change, `CUT` has to go up.
  it('are cut and read as their number says', () => {
    const body = `Unu\n# Doi\nTrei\n\n${'patru '.repeat(300)}\n\nCinci\n## Șase\n- a\n- b\n# Șapte`;
    const short = read(body).map((passage) => passage.replaceAll(/(?:patru ?)+/gu, '…'));
    expect([CUT, short]).toStrictEqual([
      4,
      [
        '# T\nUnu\n## Doi\nTrei',
        '# T\n## Doi\n…',
        '# T\n## Doi\n…\nCinci\n### Șase\n- a\n- b\n# T\nȘapte',
      ],
    ]);
  });
});
