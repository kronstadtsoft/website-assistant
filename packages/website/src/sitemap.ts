// The list of its pages that a website keeps for search engines.
import type { Listed } from '@website-assistant/core';
import { isSameSite, pageAddress, webAddress } from '@website-assistant/core/website-address';
import { follow } from './errand.ts';
import type { Fetched } from './fetching.ts';

/** A website can have thousands of lists. Its other pages are found by their links. */
const MOST = { page: 10_000, list: 8 };

/** Where the lists are. */
interface Places {
  /** Those that the website names. They can be anywhere. Null for one that nobody reads. */
  named: (string | null)[];
  /** Where a list usually is, when the website names none. */
  usual: string;
}

/** An address in a list. Null for something that nobody can read, so that the list may name more. */
type Entry = { kind: 'page' | 'list'; address: string } | null;

/** Whole only when it is sure that nothing is missing. A website without any list has an empty one. */
export async function pagesIn(
  { named, usual }: Places,
  read: (url: string) => Promise<Fetched>,
): Promise<Listed> {
  const isGuess = named.every((address) => address === null);
  const found = { page: new Set<string>(), list: new Set<string>() };
  let isWhole = true;

  /** Goes on until there are too many of one kind. */
  function add(entries: Iterable<Entry>): void {
    for (const entry of entries) {
      if (entry === null) {
        isWhole = false;
      } else if (found[entry.kind].size < MOST[entry.kind]) {
        found[entry.kind].add(entry.address);
      } else if (!found[entry.kind].has(entry.address)) {
        isWhole = false;
        return;
      }
    }
  }

  add(
    [...named, ...(isGuess ? [usual] : [])].map((address) =>
      address === null ? null : { kind: 'list', address },
    ),
  );
  // It grows while it is read.
  for (const list of found.list) {
    if (!isWhole && found.page.size === MOST.page) {
      break;
    }
    const fetched = await follow(list, read);
    if (isNothing(fetched)) {
      isWhole &&= isGuess && list === usual;
    } else {
      add(fetched.ok ? entriesIn(fetched, usual) : [null]);
    }
  }
  return { pages: [...found.page], isWhole };
}

const LIST_BEGINS = /<(?:[\w-]+:)?(?:urlset|sitemapindex)[\s/>]/u;

/** Whether there is no list at all. Many websites answer with a page where nothing is. */
function isNothing(fetched: Fetched): boolean {
  if (!fetched.ok) {
    return fetched.problem.state === 'missing';
  }
  const type = fetched.headers.get('content-type') ?? '';
  return /^\s*(?:text\/html|application\/xhtml)/iu.test(type) && !LIST_BEGINS.test(fetched.text);
}

/**
 * Lists of pages, lists of other lists, and plain texts with an address in each line.
 * @yields {Entry} In the order of the file.
 */
function* entriesIn(
  { text, url }: Extract<Fetched, { ok: true }>,
  website: string,
): Generator<Entry> {
  for (const entry of /^\s*</u.test(text) ? entriesOfXml(text) : entriesOfLines(text)) {
    // Only the rules of a website can send us to another one for its lists.
    const isOurs =
      entry?.kind !== 'list' || [url, website].some((one) => isSameSite(one, entry.address));
    yield isOurs ? entry : null;
  }
}

const KINDS = { '/urlset/url': 'page', '/sitemapindex/sitemap': 'list' } as const;
const ENTRIES = new Map<string, 'page' | 'list'>(Object.entries(KINDS));
const ADDRESSES = new Set(Object.keys(KINDS).map((entry) => `${entry}/loc`));
const LISTS = new Set(Object.keys(KINDS).map((entry) => entry.replace(/\/[^/]*$/u, '')));

function* entriesOfXml(file: string): Generator<Entry> {
  let address = '';
  let isAtEnd = false;
  for (const { path, text } of endsIn(file)) {
    const kind = ENTRIES.get(path);
    if (ADDRESSES.has(path)) {
      address = text;
    } else if (kind) {
      yield entryOf(kind, address);
      address = '';
    }
    isAtEnd = LISTS.has(path);
  }
  if (!isAtEnd) {
    yield null;
  }
}

function* entriesOfLines(file: string): Generator<Entry> {
  let isEmpty = true;
  for (const [line] of file.matchAll(/\S.*/gu)) {
    yield entryOf('page', line);
    isEmpty = false;
  }
  if (isEmpty) {
    yield null;
  }
}

function entryOf(kind: 'page' | 'list', text: string): Entry {
  const address = kind === 'page' ? pageAddress(text) : webAddress(text);
  return address === null ? null : { kind, address };
}

/** So deep nothing of a list lies, also with all that others add to it, such as pictures and news. */
const MOST_DEPTH = 10;

/** It begins where the last one ended. A tag has no other tag in it, not even in its attributes. */
const TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[(?<plain>[\s\S]*?)\]\]>|<[?!](?!--|\[)[^<>]*>|<\/(?<closed>[^\s<>/]+)\s*>|<(?<opened>[^\s<>/?!]+)(?=[\s>/])[^<>]*?(?<empty>\/?)>|(?<text>[^<]+)/guy;

/**
 * Each element when it ends, as far as the file is well written. Whoever does not see the end of the outermost one has only
 * a part of the file.
 * @yields {object} Its names from the outside, such as "/urlset/url/loc", and what stands in it behind the last element in it.
 */
function* endsIn(file: string): Generator<{ path: string; text: string }> {
  const open: OpenTag[] = [];
  let text = '';
  for (const { groups = {} } of file.matchAll(TOKEN)) {
    const { opened, closed = opened, empty } = groups;
    text += wordsIn(groups);
    if (opened !== undefined) {
      open.push(tagIn(open.at(-1), opened));
      text = '';
    }
    // Only a tag that opens a part has nothing there.
    if (closed !== undefined && empty !== '') {
      const last = open.pop();
      if (last?.name !== closed) {
        return;
      }
      yield { path: last.path, text };
      text = '';
    }
    if (open.length > MOST_DEPTH) {
      return;
    }
  }
}

interface OpenTag {
  name: string;
  path: string;
}

function tagIn(outer: OpenTag | undefined, name: string): OpenTag {
  return { name, path: `${outer?.path ?? ''}/${name.replace(/^[^:]*:/u, '')}` };
}

function wordsIn({ plain, text = '' }: Record<string, string>): string {
  return plain ?? withoutCodes(text);
}

const CODE = /&(?:#x[\da-f]{1,5}|#\d{1,6}|amp|lt|gt|quot|apos);/giu;
const NAMED: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
};

function withoutCodes(text: string): string {
  return text.replaceAll(CODE, (code) => NAMED[code.toLowerCase()] ?? letterOf(code));
}

/** "&#38;" and "&#x26;" are the same letter. */
function letterOf(code: string): string {
  return String.fromCodePoint(Number(code.slice('&#'.length, -1).replace(/^x/iu, '0x')));
}
