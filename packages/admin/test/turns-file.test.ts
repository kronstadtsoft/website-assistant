import { promisify } from 'node:util';
import type { ListedTurn } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { strFromU8, type Unzipped, unzip } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { nameOfFile, turnsFile } from '../src/conversations/turns-file.ts';

const TURN: ListedTurn = {
  id: 't',
  conversation: 'c',
  locale: 'ro',
  question: 'Când?',
  answer: 'Zilnic.',
  outcome: 'answered',
  reason: 'shown',
  helpful: true,
  // One o'clock at night in Bucharest, on the first day after New Year.
  startedAt: Date.UTC(2027, 0, 1, 23),
};

const unpacked = promisify<Uint8Array, Unzipped>((file, done) => {
  unzip(file, done);
});

/** The parts of the file, by their names. */
async function partsWith(...turns: Partial<ListedTurn>[]): Promise<(name: string) => string> {
  const file = turnsFile(
    turns.map((turn) => ({ ...TURN, ...turn })),
    (conversation) => `https://panel.test/${conversation}`,
  );
  const files = await unpacked(new Uint8Array(await file.arrayBuffer()));
  return (name) => strFromU8(must(files[name]));
}

async function sheetWith(...turns: Partial<ListedTurn>[]): Promise<string[]> {
  const part = await partsWith(...turns);
  return [...part('xl/worksheets/sheet1.xml').matchAll(/<row>(?<cells>.*?)<\/row>/gsu)].map(
    ({ groups }) => groups?.['cells'] ?? '',
  );
}

/** What stands in the cells of a line. */
function cellsOf(row = ''): string[] {
  return [...row.matchAll(/<(?:t|v)[^>]*>(?<inside>[^<]*)</gu)].map(
    ({ groups }) => groups?.['inside'] ?? '',
  );
}

describe('the file with the questions of visitors', () => {
  it('has a line for each question, under the names of the columns', async () => {
    const [head, first, second] = await sheetWith(
      {},
      { answer: null, outcome: null, helpful: null, locale: 'en' },
    );
    expect(cellsOf(head)).toStrictEqual([
      'When',
      'Question',
      'Answer',
      'Result',
      'Feedback',
      'Language',
      'Conversation',
    ]);
    const [when, ...others] = cellsOf(first);
    // Excel counts days from 1900. The second day of 2027, one hour after midnight.
    expect(Number(when)).toBeCloseTo(46_389 + 1 / 24, 6);
    const address = 'https://panel.test/c';
    expect(others).toStrictEqual(['Când?', 'Zilnic.', 'Answered', 'Helpful', 'Romanian', address]);
    expect(cellsOf(second).slice(1)).toStrictEqual([
      'Când?',
      '',
      'In progress',
      '',
      'English',
      address,
    ]);
  });

  it('keeps what a visitor wrote as text, and never as something to work out', async () => {
    const question = '=HYPERLINK("https://bad.test"; "a") & <b>\nrândul doi';
    const part = await partsWith({ question });
    const sheet = part('xl/worksheets/sheet1.xml');
    const cell =
      '=HYPERLINK(&quot;https://bad.test&quot;; &quot;a&quot;) &amp; &lt;b&gt;\nrândul doi';
    expect(sheet).toContain(
      `<c s="1" t="inlineStr"><is><t xml:space="preserve">${cell}</t></is></c>`,
    );
    expect(sheet).not.toContain('<f>');
    // Its style has the format 49, which is text. With another one, Excel would work it out after somebody opened the
    // cell and pressed Enter.
    expect(part('xl/styles.xml')).toContain('<cellStyle name="Normal" xfId="0" builtinId="0"/>');
    const [, styles = ''] = part('xl/styles.xml').split(/<\/?cellXfs[^>]*>/u);
    const formats = [...styles.matchAll(/numFmtId="(?<format>\d+)"/gu)];
    expect(formats.map(({ groups }) => groups?.['format'])).toStrictEqual(['0', '49', '0', '22']);
  });

  it('has no character that would make the whole file unreadable', async () => {
    const question = 'A\uFFFFB\uFFFEC\u0000D\u000BE\uD800F\tG\u{1F6B2}';
    const [, row] = await sheetWith({ question });
    expect(cellsOf(row)[1]).toBe('ABCDE\uFFFDF\tG\u{1F6B2}');
  });

  it('shows what looks like a code of Excel as it was written', async () => {
    const [, row] = await sheetWith({ question: 'cod_x000D_x000d_ sau _x00_' });
    expect(cellsOf(row)[1]).toBe('cod_x005F_x000D_x005F_x000d_ sau _x00_');
  });

  it('says in its name when it does not have all of them', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 2, 9) });
    expect(nameOfFile('shop', false)).toBe('shop 2027-01-02.xlsx');
    expect(nameOfFile('shop', true)).toBe('shop 2027-01-02 (partial).xlsx');
    vi.useRealTimers();
  });
});
