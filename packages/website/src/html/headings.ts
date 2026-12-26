// Decides what is a heading: the headings of the page, and the words that open a part, such as a question or a tab.
import { aroundOf, type Element, isHidden, wordsIn } from './elements.ts';
import { isOpener, isSwitch, isTab } from './openers.ts';
import { allIn, firstIn, HEADINGS, type Part, partsOf } from './part.ts';
import { isRealTable } from './table.ts';

/** The level of the words that open something. */
const QUESTION = 4;
/** In letters. More than this is not a name. */
const MOST = 200;
/** What opens in a table is read together with it. */
const IN_TABLES = wordsIn('tbody tr td th');

interface Label {
  words: Part;
  level: number;
  /** Something else stands between the two, such as the next tab, so the words belong right above the part. */
  isFar: boolean;
}

export interface Headings {
  /** Of everything that is a heading where it stands, from 1. What has 0 is not written there. */
  levels: ReadonlyMap<Part, number>;
  /** What names a part that opens, by that part. */
  above: ReadonlyMap<Part, Label>;
}

/** A heading, or something else that people press. */
interface Name {
  words: Part;
  /** The part that it opens, when it has a name in this way. */
  part: Part | undefined;
  /** It is a tab, and nothing that stands behind it is read, such as what visitors wrote. */
  isEmpty: boolean;
}

type Parts = ReadonlyMap<Element, Part>;

export function headingsOf(page: Part): Headings {
  const all = allIn(page).filter(({ tag }) => tag !== '');
  const parts = new Map(all.map((part) => [part.element, part]));
  const names = namesAmong(page, parts);
  const above = labelsOf(names, all);
  const levels = new Map(names.map((name) => [name.words, levelAt(name, above)]));
  return { levels, above };
}

/** Of the words where they stand. What only opens something else is written nowhere. */
function levelAt({ words, part, isEmpty }: Name, above: Headings['above']): number {
  const label = part && above.get(part);
  if (label?.words === words) {
    return label.isFar ? 0 : label.level;
  }
  return isEmpty ? 0 : levelOf(words);
}

function labelsOf(names: Name[], all: Part[]): Map<Part, Label> {
  const wordsAbove = new Map<Part, Part>();
  for (const { words, part } of names) {
    // The first one names it.
    if (part && !wordsAbove.has(part)) {
      wordsAbove.set(part, words);
    }
  }
  const allWords = new Set(names.map(({ words }) => words));
  const opened = new Set(all.flatMap(({ opens }) => opens));
  const stops = all.filter((part) => allWords.has(part) || opened.has(part.element));
  const following = new Map(stops.map((part, index) => [part, stops[index + 1]]));
  return new Map(
    Array.from(wordsAbove, ([part, words]) => [
      part,
      { words, level: levelOf(words) || QUESTION, isFar: following.get(words) !== part },
    ]),
  );
}

/** None in a table, because its rows are read as lines. */
function namesAmong(around: Part, parts: Parts): Name[] {
  return partsOf(around).flatMap((child) => {
    if (isRealTable(child)) {
      return [];
    }
    const part = openedBy(child, parts);
    const isEmpty = isEmptyTab(child, parts);
    if (part || isEmpty || isControl(child)) {
      return [{ words: child, part, isEmpty }];
    }
    if (levelOf(child) === 0) {
      return namesAmong(child, parts);
    }
    // What people press has all the words of the heading, or it does not name anything.
    const control = firstIn(child, (one) => openedBy(one, parts) !== undefined);
    const isAll = control?.letters === child.letters;
    const opened = control && isAll ? openedBy(control, parts) : undefined;
    return [{ words: child, part: opened, isEmpty }];
  });
}

/** A button that opens something. Others are what a shop sells at a price. */
function isControl({ tag, element, letters }: Part): boolean {
  return tag === 'button' && letters <= MOST && isOpener(element);
}

function isEmptyTab({ element, opens }: Part, parts: Parts): boolean {
  return isTab(element) && opens.length > 0 && !opens.some((opened) => parts.has(opened));
}

/** What has these words as its name. Something that opens several parts names none of them. */
function openedBy({ element, opens, letters }: Part, parts: Parts): Part | undefined {
  const [opened, ...others] = opens.filter((one) => isSwitch(element) || isHidden(one));
  const isName = letters > 0 && letters <= MOST && others.length === 0;
  return isName && opened && isApart(element, opened) ? parts.get(opened) : undefined;
}

/** A button that lies in the part only closes it. */
function isApart(control: Element, opened: Element): boolean {
  const isAround = aroundOf(control).includes(opened) || aroundOf(opened).includes(control);
  return control.tagName === 'summary' || !(isAround || IN_TABLES.has(opened.tagName));
}

function levelOf({ tag }: Part): number {
  return tag === 'summary' ? QUESTION : HEADINGS.indexOf(tag) + 1;
}
