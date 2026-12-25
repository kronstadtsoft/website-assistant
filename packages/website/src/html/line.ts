// The words of one line, as they stand in many small parts of a page.

/** What the page has between two pieces, when it is no text. */
type Gap = 'nothing' | 'a part begins' | 'a part ends' | 'two parts';

interface Piece {
  words: string;
  /** What is before it. */
  gap: Gap;
  /** A sign is a dash or a comma that the page keeps from screen readers. */
  kind: 'words' | 'picture' | 'sign';
}

/** Such a sign belongs to a number also when nothing else is beside it. */
const OF_A_NUMBER = /^\s*[\p{Sc}%]\s*$/u;

/** Often only the style of a page keeps two parts from each other, such as a day and its hours. */
export class Line {
  #pieces: Piece[] = [];
  #gap: Gap = 'nothing';

  /** A part of the page begins here. */
  begin(): void {
    const isFirst = this.#gap === 'nothing' || this.#gap === 'a part begins';
    this.#gap = isFirst ? 'a part begins' : 'two parts';
  }

  /** A part of the page ends here. */
  end(): void {
    this.#gap = this.#gap === 'two parts' ? 'two parts' : 'a part ends';
  }

  write(words: string, kind: Piece['kind'] = 'words'): void {
    // A line does not begin with a space.
    const isNothing = words === '' || (this.#pieces.length === 0 && words.trim() === '');
    if (!isNothing) {
      this.#pieces.push({ words, gap: this.#gap, kind });
      this.#gap = 'nothing';
    }
  }

  /** What stands apart from the words around it, also when it has no words itself. */
  writeApart(words: string, kind: Piece['kind']): void {
    this.#gap = 'two parts';
    this.write(words, kind);
    this.#gap = 'two parts';
  }

  /** All of it. The next words begin a new line. */
  take(): { text: string; isPicture: boolean } {
    const told = new Set(
      this.#pieces.filter(({ kind }) => kind === 'words').map(({ words }) => words.trim()),
    );
    const last = this.#pieces.findLastIndex(
      ({ kind, words }) => kind !== 'sign' && words.trim() !== '',
    );
    const texts: string[] = [];
    let before = '';
    for (const [index, piece] of this.#pieces.entries()) {
      const { kind, words } = piece;
      const isBetween = texts.length > 0 && index < last;
      const isSign = kind === 'sign' && (isBetween || OF_A_NUMBER.test(words));
      if (kind === 'words' || isSign || (kind === 'picture' && !told.has(words))) {
        texts.push(between(before, piece, texts.length === 1) + words);
        before = words;
      }
    }
    this.#pieces = [];
    this.#gap = 'nothing';
    return { text: texts.join(''), isPicture: [...told].every((words) => words === '') };
  }
}

/** So many letters decide what is between two pieces. */
const NEAR = 3;
/** The end of a word, of a price, or of a part of a sentence. */
const WORD_ENDS = /[\p{L}\d)\]]$|\d\s?[€$£%]$|[\p{L})][,:;!?…]$/u;
const WORD_BEGINS = /^[\p{L}\d(€$£]/u;
/** With a small letter behind the point it is an address. */
const SENTENCE_ENDS = /[\p{L})]\.$/u;
const SENTENCE_BEGINS = /^[\p{Lu}\d(]/u;

/** What to write between two pieces, when the page has nothing there. */
function between(before: string, { words, gap }: Piece, isSecond: boolean): string {
  const end = before.slice(-NEAR);
  if (gap === 'nothing') {
    return '';
  }
  if (/^\d/u.test(words) && /[\p{L}\d]$/u.test(end)) {
    // "10" and "150 lei" are not 10150 lei, and "1" and "25 lei" may well be 125. "Luni" and "9:00" are two words.
    return /\d$/u.test(end) ? ' | ' : ' ';
  }
  const isLargeLetter = isSecond && /^\p{Lu}$/u.test(before) && /^\p{Ll}/u.test(words);
  return gap === 'two parts' && areTwo(end, words) && !isLargeLetter ? ' ' : '';
}

function areTwo(end: string, words: string): boolean {
  return (
    (WORD_ENDS.test(end) && WORD_BEGINS.test(words)) ||
    (SENTENCE_ENDS.test(end) && SENTENCE_BEGINS.test(words))
  );
}
