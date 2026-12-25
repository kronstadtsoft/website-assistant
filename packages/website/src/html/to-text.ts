// Writes a part of a page as blocks of plain text.
import { contactIn, isNamedIn, protectedEmail, showsContact } from './contact-link.ts';
import { inOneLine, isAbsent, wordsIn } from './elements.ts';
import { type Headings, headingsOf } from './headings.ts';
import { Line } from './line.ts';
import { raised, withRaised } from './numbers.ts';
import { firstIn, HEADINGS, isPart, type Part } from './part.ts';
import { isOfPictures, withoutNames, wordsOfPicture } from './pictures.ts';
import type { Room } from './room.ts';
import { isRealTable, linesOfTable } from './table.ts';

export interface Block {
  /** A picture is what stands alone and only describes one. */
  kind: 'heading' | 'text' | 'item' | 'picture';
  /** Of a heading, from 1. Otherwise 0. */
  level: number;
  text: string;
}

/** What begins on a new line. */
const BLOCKS = wordsIn(
  'address article aside blockquote body caption center dd details div dl dt fieldset figcaption figure footer form ' +
    'h1 h2 h3 h4 h5 h6 header hr legend li main nav ol p pre section select table tbody td tfoot th thead tr ul',
);
/** What is one line of a list. */
const ITEMS = wordsIn('li option');
/** What a line of a list cannot have in it. */
const APART = wordsIn('ul ol dl table');
const ENDS = wordsIn('. , ; : ! ?');

/** Without words, a page with pictures needs its scripts. */
export function blocksOf(page: Part, room: Room): Block[] {
  const blocks = write(page, { headings: headingsOf(page), room, isInLink: false }).map(
    (block) => ({ ...block, text: inOneLine(withRaised(block.text)) }),
  );
  return isOfPictures(blocks) ? [] : withoutNames(blocks);
}

/** What a writer has to know. */
interface Around {
  headings: Headings;
  room: Room;
  /** What a link dials is written once for all that lies in it, also when there is another link in it. */
  isInLink: boolean;
}

function write(part: Part, around: Around): Block[] {
  const writer = new Writer(around);
  writer.read(part);
  return writer.end();
}

/** The lines stay apart, so that two numbers do not become one. */
function inOne(blocks: Block[]): string {
  let last = '';
  const pieces: string[] = [];
  for (const { text } of blocks) {
    if (last !== '') {
      pieces.push(ENDS.has(last) ? ' ' : ', ');
    }
    pieces.push(text);
    last = text.at(-1) ?? '';
  }
  return pieces.join('');
}

/** The headings in a part stand below the words that open it. */
interface Below {
  level: number;
  /** How many levels lower they all are. The first of them decides it. */
  shift: number | null;
}

class Writer {
  #around: Around;
  readonly #blocks: Block[] = [];
  readonly #line = new Line();
  #below: Below = { level: 0, shift: null };

  constructor(around: Around) {
    this.#around = around;
  }

  end(): Block[] {
    this.#endLine();
    return this.#blocks;
  }

  read({ children }: Part): void {
    for (const child of children) {
      if (isPart(child)) {
        this.#part(child);
      } else {
        this.#text(child);
      }
    }
  }

  #text(text: string): void {
    const [first = '', ...others] = text.split('\n');
    this.#line.write(first);
    for (const line of others) {
      this.#endLine();
      this.#line.write(line);
    }
  }

  #part(part: Part): void {
    const label = this.#around.headings.above.get(part);
    if (!label) {
      this.#inside(part);
      return;
    }
    const level = this.#levelOf(label.level);
    if (label.isFar) {
      this.#add('heading', this.#nameIn(label.words), level);
    }
    const around = this.#below;
    this.#below = { level, shift: null };
    this.#inside(part);
    this.#below = around;
  }

  #inside(part: Part): void {
    const { tag } = part;
    const level = this.#around.headings.levels.get(part);
    if (level !== undefined) {
      this.#heading(part, level);
    } else if (ITEMS.has(tag) && !firstIn(part, (one) => this.#isApart(one))) {
      const blocks = write(part, this.#around);
      this.#add(isOfPictures(blocks) ? 'picture' : 'item', inOne(blocks));
    } else if (isRealTable(part)) {
      for (const line of linesOfTable(part, (cell) => this.#textOf(cell))) {
        this.#add('item', line);
      }
    } else if (BLOCKS.has(tag)) {
      this.#endLine();
      this.read(part);
      this.#endLine();
    } else {
      this.#inLine(part);
    }
  }

  /** Whether it does not fit in a line of a list, such as a heading, or an answer below its question. */
  #isApart(part: Part): boolean {
    const { above, levels } = this.#around.headings;
    return APART.has(part.tag) || above.has(part) || (levels.get(part) ?? 0) > 0;
  }

  #gap({ element, children: [sign] }: Part): void {
    if (isAbsent(element)) {
      this.#line.begin();
      this.#line.end();
    } else if (BLOCKS.has(element.tagName)) {
      this.#endLine();
    } else {
      this.#line.writeApart(typeof sign === 'string' ? sign : '', 'sign');
    }
  }

  #inLine(part: Part): void {
    switch (part.tag) {
      case '': {
        this.#gap(part);
        break;
      }
      case 'wbr': {
        break;
      }
      case 'br': {
        this.#endLine();
        break;
      }
      case 'img': {
        this.#line.writeApart(wordsOfPicture(part.element), 'picture');
        break;
      }
      case 'sup': {
        this.#line.write(raised(this.#textOf(part)));
        this.#line.end();
        break;
      }
      case 'sub': {
        this.read(part);
        this.#line.end();
        break;
      }
      default: {
        this.#line.begin();
        this.#words(part);
        this.#line.end();
      }
    }
  }

  #words(part: Part): void {
    const email = protectedEmail(part.element);
    const contact = this.#around.isInLink ? undefined : contactIn(part.element);
    if (email !== undefined) {
      this.#line.write(email);
    } else if (contact === undefined) {
      this.read(part);
    } else {
      this.#contact(part, contact);
    }
  }

  #contact(part: Part, contact: string): void {
    const around = this.#around;
    this.#around = { ...around, isInLink: true };
    const words = this.#textOf(part);
    if (isNamedIn(words, contact)) {
      // All of it is one number.
      this.#line.write(words.replaceAll(' | ', ' '));
    } else {
      this.read(part);
      const added = words === '' ? contact : ` (${contact})`;
      this.#line.write(showsContact(words, contact) ? '' : added);
    }
    this.#around = around;
  }

  /** What it opens itself stands elsewhere, so the names of a long row of them do not end up in each other. */
  #nameIn(words: Part): string {
    const { levels } = this.#around.headings;
    return inOne(write(words, { ...this.#around, headings: { levels, above: new Map() } }));
  }

  /** All that is in it, in one line. */
  #textOf(part: Part): string {
    return inOne(write(part, this.#around));
  }

  #heading(part: Part, level: number): void {
    if (level > 0) {
      this.#add('heading', this.#textOf(part), this.#levelOf(level));
    }
  }

  #levelOf(level: number): number {
    const below = this.#below;
    below.shift ??= Math.max(below.level + 1 - level, 0);
    return Math.min(Math.max(level + below.shift, below.level + 1), HEADINGS.length);
  }

  #endLine(): void {
    const { text, isPicture } = this.#line.take();
    this.#push({ kind: isPicture ? 'picture' : 'text', level: 0, text });
  }

  #add(kind: Block['kind'], text: string, level = 0): void {
    this.#endLine();
    this.#push({ kind, level, text });
  }

  #push(block: Block): void {
    const text = inOneLine(block.text);
    const isEmpty = block.kind === 'picture' ? !/[\p{L}\d]/u.test(text) : text === '';
    if (!isEmpty) {
      this.#around.room.take(text.length);
      this.#blocks.push({ ...block, text });
    }
  }
}
