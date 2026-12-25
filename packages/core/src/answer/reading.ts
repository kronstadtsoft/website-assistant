// What the models read for an answer: texts in paragraphs with numbers, so that every sentence can say where it comes from.
import { headingsAfter, type Passage, type ReadPart } from '../knowledge/passages.ts';
import type { Found } from '../knowledge/search.ts';
import type { TextName } from '../knowledge/text-store.ts';
import { must } from '../shared/must.ts';
import type { Source } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';
import type { Trust } from './trust.ts';

/** A whole text, or the contacts in the settings of the site. */
export interface ReadText {
  /** Null for the contacts. */
  name: TextName | null;
  /** All of it, when visitors get it word for word. */
  exact: string | null;
  paragraphs: Paragraph[];
}

/** Of the website, it holds no contact that the team has not confirmed. */
export interface Paragraph {
  /** By this the models name it. The first one is 1. */
  number: number;
  source: ReadText;
  /** The piece of its text that has these headings. All paragraphs of a piece stand together. */
  part: Pick<ReadPart, 'path'>;
  /** The title and the headings above it. */
  path: string[];
  words: string;
}

export interface Reading {
  /** What was found for the question. The writer reads it. */
  found: string;
  /** Of the texts that were found, in the order of their numbers. */
  all: readonly Paragraph[];
  /** The paragraphs with these numbers. Models can also name one that they did not read, or that does not exist. */
  named: (numbers: number[]) => Paragraph[];
  /**
   * What the check reads: these paragraphs, what the team wrote about the question, and the others of the same texts,
   * because an exception often stands in the next one. The nearest come first when a text is too long. Null when these
   * alone are too much.
   */
  around: (named: Paragraph[]) => string | null;
  /** Of the same site, and as long as what the check reads at most. So its price is known before. */
  most: string;
}

/** In letters. */
const AROUND = 30_000;

type Hide = (words: string) => string;

/** Nobody looks for contacts in what is not read, because whole texts can be long. */
class PageParagraph implements Paragraph {
  readonly number: number;
  readonly source: ReadText;
  readonly part: Paragraph['part'];
  readonly #words: string;
  readonly #hide: Hide;
  #hidden: string | null = null;

  constructor({ number, source, part, words }: Omit<Paragraph, 'path'>, hide: Hide) {
    this.number = number;
    this.source = source;
    this.part = part;
    this.#words = words;
    this.#hide = hide;
  }

  get path(): string[] {
    return this.part.path.map((heading) => this.#hide(heading));
  }

  get words(): string {
    this.#hidden ??= this.#hide(this.#words);
    return this.#hidden;
  }
}

export function createReading(
  { name, contacts }: Pick<SiteSettings, 'name' | 'contacts'>,
  { by, texts, passages, byTeam }: Pick<Found, 'by' | 'texts' | 'passages' | 'byTeam'>,
  trust: Pick<Trust, 'hidden'>,
): Reading {
  const all: Paragraph[] = [];
  const hide = remembered(trust.hidden);
  function add(source: ReadText, part: Paragraph['part'], words: string): Paragraph {
    const own = { number: all.length + 1, source, part, words };
    const isPage = source.name?.kind === 'page';
    const paragraph = isPage ? new PageParagraph(own, hide) : { ...own, path: part.path };
    all.push(paragraph);
    source.paragraphs.push(paragraph);
    return paragraph;
  }

  const own: ReadText = { name: null, exact: null, paragraphs: [] };
  const inSettings = { path: [name] };
  for (const { label, href } of contacts) {
    add(own, inSettings, `${label}: ${asWritten(href)}`);
  }
  const read = new Map<Passage, Paragraph[]>();
  for (const { text, exact, passages: ofText } of texts) {
    const source: ReadText = { name: text, exact, paragraphs: [] };
    for (const passage of ofText) {
      const paragraphs = passage.parts.flatMap((part) =>
        part.paragraphs.map((words) => add(source, part, words)),
      );
      read.set(passage, paragraphs);
    }
  }

  const nearest = [own.paragraphs, ...passages.map((one) => read.get(one) ?? [])];
  const found = sectionsOf(nearest);
  const isFound = new Set(nearest.flat());
  const team = byTeam.flatMap((passage) => read.get(passage) ?? []);
  return {
    found,
    all,
    named: (numbers) =>
      [...new Set(numbers)]
        .flatMap((number) => all[number - 1] ?? [])
        .filter((paragraph) => isFound.has(paragraph)),
    around: (named) => around(named, team),
    most: (by === 'all' ? found : found.padEnd(AROUND, found)).slice(0, AROUND),
  };
}

/** Headings stand above many paragraphs, and many of them say the same. */
function remembered(hide: Hide): Hide {
  const hidden = new Map<string, string>();
  return (words) => {
    const known = hidden.get(words) ?? hide(words);
    hidden.set(words, known);
    return known;
  };
}

/** With as much as fits: first what the team wrote about the question, and then what stands nearest. */
function around(named: Paragraph[], team: Paragraph[]): string | null {
  let read = inOrder(new Set(named));
  if (read.length > AROUND) {
    return null;
  }
  const others = [...team, ...besides(named)];
  let count = 0;
  let isGrowing = true;
  // The steps double until it is too much, and then they halve. So most of a long page is never looked at.
  for (let step = 1; step >= 1; step = isGrowing ? step * 2 : Math.floor(step / 2)) {
    const more = inOrder(new Set([...named, ...others.slice(0, count + step)]));
    const fits = count + step <= others.length && more.length <= AROUND;
    isGrowing &&= fits;
    if (fits) {
      count += step;
      read = more;
    }
  }
  return read;
}

function inOrder(some: ReadonlySet<Paragraph>): string {
  const sources = new Set(Array.from(some, ({ source }) => source));
  return sectionsOf(
    Array.from(sources, (source) => source.paragraphs.filter((one) => some.has(one))),
  );
}

/** An address as people write it, without what only a browser needs. */
function asWritten(href: string): string {
  return /^(?:tel|mailto):(?<address>[^?]*)/iu.exec(href)?.groups?.['address'] ?? href;
}

/** What stands beside them in their texts, the nearest first. */
function besides(named: Paragraph[]): Paragraph[] {
  return [...Map.groupBy(named, ({ source }) => source)]
    .flatMap(([source, some]) => distances(source.paragraphs, new Set(some)))
    .toSorted((one, other) => one.distance - other.distance)
    .map(({ paragraph }) => paragraph);
}

interface Distance {
  paragraph: Paragraph;
  /** How many paragraphs away the nearest one is that is named. */
  distance: number;
}

/** From both ends, so that it takes no longer when many are named. */
function distances(paragraphs: Paragraph[], named: Set<Paragraph>): Distance[] {
  const after = since(paragraphs, named);
  const before = since(paragraphs.toReversed(), named).toReversed();
  return paragraphs.map((paragraph, index) => ({
    paragraph,
    distance: Math.min(must(after[index]), must(before[index])),
  }));
}

/** How long ago the last one was named, for each of them. */
function since(paragraphs: Paragraph[], named: Set<Paragraph>): number[] {
  let distance = Number.POSITIVE_INFINITY;
  return paragraphs.map((paragraph) => {
    distance = named.has(paragraph) ? 0 : distance + 1;
    return distance;
  });
}

/** As the instructions of the models call them. */
const AUTHORS: Record<Source, string> = { text: 'team', page: 'website' };

/** Each list holds neighbours from one text. */
function sectionsOf(lists: Paragraph[][]): string {
  return lists
    .flatMap(([first, ...others]) => (first ? [sectionOf(first, others)] : []))
    .join('\n');
}

function sectionOf(first: Paragraph, others: Paragraph[]): string {
  const lines: string[] = [];
  let before: string[] = [];
  for (const paragraph of [first, ...others]) {
    const { path } = paragraph;
    lines.push(...headingsAfter(before, path), lineOf(paragraph));
    before = path;
  }
  return sectionAround(first.source, asData(lines.join('\n')));
}

function sectionAround({ name }: ReadText, words: string): string {
  return `<section by="${AUTHORS[name?.kind ?? 'text']}">\n${words}\n</section>`;
}

function lineOf({ number, words }: Paragraph): string {
  return `[${number}] ${withoutNumbers(words)}`;
}

/** A line of a page cannot pass itself off as another paragraph. */
function withoutNumbers(words: string): string {
  return words.replaceAll(/^\[(?<number>\d+)\]/gmu, '($<number>)');
}

/** What a tag is about cannot close it or open another one. */
export function asData(text: string): string {
  return text.replaceAll(
    /<(?=\s*(?:\/\s*)?(?:section|site|earlier|question|rejected|answer)\b)/giu,
    '‹',
  );
}
