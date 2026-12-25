// A text in parts, so that a model reads only what a question is about, and knows under which headings it stands.
import { contactsIn } from '../contacts/contacts.ts';
import { grouped } from '../shared/grouped.ts';
import { visible } from '../shared/plain-text.ts';

/** What stands under the same headings, or a piece of it when that is long. */
export interface Part {
  /** From the highest to the lowest. */
  headings: string[];
  paragraphs: string[];
}

/** A heading, or a paragraph. */
interface Block {
  /** Its place in the text. */
  at: number;
  /** Of a heading, from 1. Of a paragraph 0. */
  level: number;
  words: string;
}

/** In letters. What is longer is cut, so that a model reads only what it needs and a search compares things of one size. */
const LONG = 1500;
/** In letters. Longer than what people write as one number, or as one mailbox. */
const NEAR = 200;
/** Hardly a page has more. Each one needs memory for a part of its own, and what comes after them does not. */
const MOST_HEADINGS = 1000;
/** In letters. A longer heading is a paragraph that somebody made large. */
const LONG_HEADING = 200;
const HEADING = /^(?<marks>#{1,6}) (?<words>.+)$/u;
/** A heading stands alone, also when people write the text right under it. */
const HEADING_LINES = /^(?=#{1,6} )(?<line>.+)$/gmu;

export function partsOf(body: string): Part[] {
  const blocks = blocksOf(body);
  const tooMany = blocks.filter(({ level }) => level > 0)[MOST_HEADINGS];
  const sections = tooMany
    ? [
        ...sectionsOf(blocks.slice(0, tooMany.at)),
        ...oneSectionOf([...headingsAbove(blocks, tooMany), ...blocks.slice(tooMany.at)]),
      ]
    : sectionsOf(blocks);
  return sections.flatMap(({ headings, paragraphs }) => {
    const pieces = paragraphs.flatMap((paragraph) => piecesOf(paragraph));
    return grouped(pieces, ({ length }) => length, LONG).map((some) => ({
      headings,
      paragraphs: some,
    }));
  });
}

/** What stands under each heading, however long it is. */
function sectionsOf(blocks: Block[]): Part[] {
  const sections: Part[] = [];
  let above: Block[] = [];
  let section: Part | null = null;
  for (const block of blocks) {
    const { at, level, words } = block;
    const below = blocks[at + 1];
    // With nothing below it, a heading is all that is said there, such as "Open day and night".
    const isAbove = level > 0 && below !== undefined && (below.level === 0 || below.level > level);
    if (level > 0) {
      above = above.filter((heading) => heading.level < level);
      section = null;
    }
    if (isAbove) {
      above = [...above, block];
    } else {
      if (!section) {
        section = { headings: wordsOf(above), paragraphs: [] };
        sections.push(section);
      }
      section.paragraphs.push(words);
    }
  }
  return sections;
}

/** From the highest to the lowest. */
function headingsAbove(blocks: Block[], { at, level }: Block): Block[] {
  let above: Block[] = [];
  for (const block of blocks.slice(0, at).filter((one) => one.level > 0)) {
    above = [...above.filter((heading) => heading.level < block.level), block];
  }
  return above.filter((heading) => heading.level < level);
}

/** Each heading is the first line of what stands below it. */
function oneSectionOf(blocks: Block[]): Part[] {
  const paragraphs: string[] = [];
  let above = '';
  for (const { level, words } of blocks) {
    above += words;
    if (level > 0 && above.length < LONG) {
      above += '\n';
    } else {
      paragraphs.push(above);
      above = '';
    }
  }
  const all = [...paragraphs, above.trim()].filter((paragraph) => paragraph !== '');
  return all.length === 0 ? [] : [{ headings: [], paragraphs: all }];
}

function wordsOf(headings: Block[]): string[] {
  return headings.map(({ words }) => words);
}

function piecesOf(paragraph: string): string[] {
  const pieces: string[] = [];
  let rest = paragraph;
  while (rest.length > LONG) {
    const end = beforeContact(rest, endIn(rest.slice(0, LONG)));
    pieces.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  return [...pieces, rest];
}

/** Half a phone number looks like none. */
function beforeContact(text: string, end: number): number {
  // From a space to a space, unless there is none for a long way.
  const from = Math.max(text.lastIndexOf(' ', Math.max(end - NEAR, 0)) + 1, end - 2 * NEAR);
  const next = text.indexOf(' ', end + NEAR);
  const near = text.slice(from, Math.min(next === -1 ? text.length : next, end + 2 * NEAR));
  const across = contactsIn(near).find(
    ({ start, end: last }) => from + start < end && end < from + last,
  );
  return across && from + across.start > 0 ? from + across.start : end;
}

/** Where a long paragraph is best cut: behind a line, a sentence or a word, and not near its beginning. */
function endIn(text: string): number {
  const sentence = Math.max(...['. ', '! ', '? ', '… '].map((end) => text.lastIndexOf(end)));
  const places = [text.lastIndexOf('\n'), sentence, text.lastIndexOf(' ')];
  const place = places.find((one) => one > text.length / 2);
  return place === undefined ? text.length : place + 1;
}

/** A text as the assistant reads it. */
export function blocksOf(body: string): Block[] {
  return paragraphsOf(body).map((paragraph, at) => ({ at, ...blockOf(paragraph) }));
}

function blockOf(paragraph: string): Omit<Block, 'at'> {
  const { marks = '', words = paragraph } = HEADING.exec(paragraph)?.groups ?? {};
  return { level: words.length > LONG_HEADING ? 0 : marks.length, words };
}

/** The lines stay, because each line of a list or of a table says something of its own. */
function paragraphsOf(body: string): string[] {
  return visible(body)
    .replaceAll(HEADING_LINES, '\n$<line>\n')
    .split(/\n\s*\n/u)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => line.replaceAll(/\s+/gu, ' ').trim())
        .filter((line) => line !== '')
        .join('\n'),
    )
    .filter((paragraph) => paragraph !== '');
}
