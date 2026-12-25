// Turns each row of a table into a line that can be understood without the others.
import { attribute, childrenOf, isAbsent, wordsIn } from './elements.ts';
import { firstIn, gapOf, HEADINGS, type Part, partsOf, sumOf } from './part.ts';

interface Cell {
  text: string;
  /** The first column that it stands in, and how many it takes. */
  column: number;
  width: number;
  /** The first row that it does not reach. */
  end: number;
}

const GROUPS = wordsIn('thead tbody tfoot');
/** Nobody means more, and a wrong number must not fill the memory. */
const MOST_COLUMNS = 100;
/** In letters. What stands in several rows is written again in each of them, unless it is longer. */
const LONG = 200;
/** In letters. Without a limit, a large table would become far larger. */
const MOST_REPEATED = 50_000;
/** Stands where a text would be too long to write it again. */
const ABOVE = '…';
const BETWEEN = ' | ';

/** Others only arrange the parts of the page. */
export function isRealTable(part: Part): boolean {
  if (part.tag !== 'table' || firstIn(part, ({ tag }) => tag === 'table')) {
    return false;
  }
  return hasTitles(rowsOf(part)) || !firstIn(part, ({ tag }) => HEADINGS.includes(tag));
}

/**
 * One after the other, because a small table can become a very long text.
 * @yields {string} What stands above the table, and its rows. A row without a text is empty.
 */
export function* linesOfTable(table: Part, textOf: (cell: Part) => string): Generator<string> {
  for (const caption of partsOf(table).filter(({ tag }) => tag === 'caption')) {
    yield textOf(caption);
  }
  const rows = rowsOf(table);
  const above = hasTitles(rows) ? rows[0] : undefined;
  const absent = above && absentIn(above);
  let titles: Cell[] | undefined;
  for (const { row, cells } of placedIn(table, textOf)) {
    if (row === above && sumOf(cells, ({ text }) => text.length) * rows.length < MOST_REPEATED) {
      titles = cells;
    } else {
      // When other cells than those of the titles are not there, nobody knows what stands under which title.
      yield titles && absentIn(row) === absent ? withTitles(cells, titles) : plain(cells);
    }
  }
}

/** Those that visitors see. */
function rowsOf(table: Part): Part[] {
  return groupsOf(table).flatMap((group) => partsOf(group).filter(({ tag }) => tag === 'tr'));
}

function groupsOf(table: Part): Part[] {
  return partsOf(table).filter(({ tag }) => GROUPS.has(tag));
}

/** Only when the page says so, and only in the first row. A guess could give a number a wrong meaning. */
function hasTitles([first, ...rest]: Part[]): boolean {
  return (
    first !== undefined &&
    rest.length > 0 &&
    areTitles(first) &&
    !rest.some((row) => areTitles(row))
  );
}

/** One title alone is only the name of the rows below it. */
function areTitles(row: Part): boolean {
  const cells = cellsOf(row);
  return (
    cells.length <= MOST_COLUMNS &&
    cells.filter((cell) => isTitle(cell)).length > 1 &&
    cells.every((cell) => isTitle(cell) || cell.letters === 0)
  );
}

function isTitle({ element }: Part): boolean {
  return element.tagName === 'th';
}

/** Also when nobody sees what is in it. */
function takesPlace({ tag, element }: Part): boolean {
  return tag !== '' || !isAbsent(element);
}

function cellsOf(row: Part): Part[] {
  return allCellsOf(row).filter((cell) => takesPlace(cell));
}

function absentIn(row: Part): number {
  return allCellsOf(row).length - cellsOf(row).length;
}

/** Also a row that takes a place without being seen has cells that reach into the next one. */
function allCellsOf(row: Part): Part[] {
  const parts = row.tag === '' ? childrenOf(row.element).map((cell) => gapOf(cell)) : partsOf(row);
  return parts.filter(({ element }) => /^t[dh]$/u.test(element.tagName));
}

/**
 * The cells of each row, also those that began in a row above. No cell goes on in the next group.
 * @yields {{ row: Part, cells: Cell[] }} The rows that visitors see.
 */
function* placedIn(
  table: Part,
  textOf: (cell: Part) => string,
): Generator<{ row: Part; cells: Cell[] }> {
  let left = MOST_REPEATED;
  function again(cell: Cell): Cell[] {
    const text = cell.text.length > LONG ? ABOVE : cell.text;
    left -= text.length + BETWEEN.length;
    return left > 0 ? [{ ...cell, text }] : [];
  }
  for (const group of groupsOf(table)) {
    // A row that is not there has no place, so that the cells above it reach into the one below it.
    const rows = partsOf(group).filter((row) => row.element.tagName === 'tr' && takesPlace(row));
    let above: Cell[] = [];
    for (const [index, row] of rows.entries()) {
      const own = ownCellsOf(row, { above, index }, textOf);
      if (row.tag !== '') {
        yield { row, cells: inOrder([...above.flatMap((cell) => again(cell)), ...own]) };
      }
      above = inOrder([...above, ...own]).filter(({ end }) => end > index + 1);
    }
  }
}

function inOrder(cells: Cell[]): Cell[] {
  return cells.toSorted((one, other) => one.column - other.column);
}

function ownCellsOf(
  row: Part,
  { above, index }: { above: Cell[]; index: number },
  textOf: (cell: Part) => string,
): Cell[] {
  let column = 0;
  return cellsOf(row).map((part) => {
    column = freeColumn(above, column);
    const width = Math.min(spanOf(part, 'colspan') || 1, MOST_COLUMNS);
    const height = column < MOST_COLUMNS ? spanOf(part, 'rowspan') : 1;
    const text = part.tag === '' ? '' : textOf(part);
    // With 0 it goes on to the end of its group.
    const cell = { text, column, width, end: height === 0 ? Infinity : index + height };
    column += width;
    return cell;
  });
}

function freeColumn(above: Cell[], from: number): number {
  let column = from;
  for (const cell of above) {
    if (cell.column <= column && column < cell.column + cell.width) {
      column = cell.column + cell.width;
    }
  }
  return column;
}

function spanOf({ element }: Part, name: 'colspan' | 'rowspan'): number {
  const { digits = '1' } =
    /^\s*\+?(?<digits>\d+)/u.exec(attribute(element, name) ?? '')?.groups ?? {};
  return Number(digits);
}

/** What stands under several titles gets all of them. What is as wide as the table is a title itself. */
function withTitles(row: Cell[], titles: Cell[]): string {
  const named = titles.filter(({ text }) => text !== '');
  const end = Math.max(...titles.map(({ column, width }) => column + width));
  return row
    .filter(({ text }) => text !== '')
    .map(({ text, column, width }) => {
      const above = named.filter(
        (title) => title.column < column + width && column < title.column + title.width,
      );
      return above.length === 0 || (column === 0 && width >= end)
        ? text
        : `${above.map((title) => title.text).join(' / ')}: ${text}`;
    })
    .join('; ');
}

/** A cell without text stays, because the others would seem to stand in another column. */
function plain(row: Cell[]): string {
  if (row.every(({ text }) => text === '')) {
    return '';
  }
  const [one, other, ...more] = row.map(({ text }) => text);
  return more.length === 0
    ? [one, other].filter(Boolean).join(': ')
    : row.map(({ text }) => text || '-').join(BETWEEN);
}
