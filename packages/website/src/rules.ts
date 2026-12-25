// What a website lets machines do, from its robots.txt, from its headers and from its pages.
import { webAddress } from '@website-assistant/core/website-address';
import robotsParser from 'robots-parser';
import { type Errand, follow } from './errand.ts';
import { NAME, type Wanted } from './fetching.ts';

export interface Rules {
  allows: (url: string) => boolean;
  /** Where its lists of pages are. Null for one that nobody reads, so that the others are not taken for all. */
  lists: (string | null)[];
}

/** Whatever kind of file it calls itself, it can forbid something. */
const RULES: Wanted = { types: null, mostBytes: 1_000_000 };
/** For this reader. Each of them is compared with the address of every page. */
const MOST_RULES = 5000;
/** Nobody asks for so many. */
const MOST_LISTS = 100;

/** After these there can be rules that nobody has read. When they are closed, each page says itself whether it is too. */
const MAY_FORBID = new Set(['failed', 'too large']);

const US = NAME.toLowerCase();
const EVERYBODY = '*';

/** Null when they cannot be read now, so that nobody knows. Without the file everything is allowed. */
export async function rulesOf(origin: string, errand: Errand): Promise<Rules | null> {
  const address = `${origin}/robots.txt`;
  const fetched = await follow(address, async (url) => errand.ask(url, RULES));
  if (!fetched.ok && MAY_FORBID.has(fetched.problem.state)) {
    return null;
  }
  const file = fetched.ok ? fetched.text : '';
  const rules = rulesIn(file);
  if (rules.length > MOST_RULES) {
    return null;
  }
  const parsed = robotsParser(address, [`user-agent: ${EVERYBODY}`, ...rules].join('\n'));
  return {
    allows: (url) => parsed.isDisallowed(url, NAME) !== true,
    lists: listsIn(file, address),
  };
}

const LISTS = /^[^\S\r\n]*sitemap[^\S\r\n]*:[^\S\r\n]*(?<list>[^\s#][^\r\n#]*)/gimu;

function listsIn(file: string, address: string): Rules['lists'] {
  return Array.from(file.matchAll(LISTS).take(MOST_LISTS + 1), ({ groups }, index) =>
    index < MOST_LISTS ? webAddress(groups?.['list'] ?? '', address) : null,
  );
}

/** Behind the name of a reader there can be a version. */
const LINES =
  /^[^\S\r\n]*(?:user-agent[^\S\r\n]*:[^\S\r\n]*(?<reader>\*|[a-z_-]*)|(?<rule>(?:dis)?allow[^\S\r\n]*:[^\r\n#]*))/gimu;

/**
 * Only the rules for this reader. The parser keeps each rule once for each reader that it is for, and a small file can name
 * thousands of them above thousands of rules.
 */
function rulesIn(file: string): string[] {
  const groups: { readers: Set<string>; rules: string[] }[] = [];
  for (const { groups: { reader = '', rule } = {} } of file.matchAll(LINES)) {
    const last = groups.at(-1);
    if (rule !== undefined) {
      last?.rules.push(rule);
    } else if (last?.rules.length === 0) {
      // Several readers can stand above the same rules.
      last.readers.add(reader.toLowerCase());
    } else {
      groups.push({ readers: new Set([reader.toLowerCase()]), rules: [] });
    }
  }
  // What is for everybody holds only for those who are not named.
  const wanted = [US, EVERYBODY]
    .map((name) => groups.filter(({ readers }) => readers.has(name)))
    .find((some) => some.length > 0);
  return wanted?.flatMap(({ rules }) => rules) ?? [];
}

/** In a page, whom a wish can be for. */
export const READERS: ReadonlySet<string> = new Set(['robots', US]);

/**
 * What a page asks machines to do with it, such as "noindex". Between two wishes there is a comma or only a space. A value
 * stays with its name, such as "max-snippet: 20". So does what is for another machine, such as "googlebot: noindex".
 * Nobody can tell whom the words after that are for, because several headers arrive as one. Then they count for us too.
 */
export function wishesIn(list: string): string[] {
  return list
    .toLowerCase()
    .replaceAll(/\s+/gu, ' ')
    .replaceAll(/ ?: ?/gu, ':')
    .split(/[ ,]+/u)
    .map((wish) => (wish.startsWith(`${US}:`) ? wish.slice(US.length + 1) : wish));
}
