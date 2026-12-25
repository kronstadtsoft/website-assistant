// Links, also those that are only the name of a website, such as camping.ro.
import endings from 'tlds' with { type: 'json' };
import type { Contact } from './contact.ts';
import { withPlainSigns } from './plain-signs.ts';

/** Nothing of a link stands behind these. */
const LINK_PART = String.raw`[^\s"”“„'’‘«»<>]`;
const OPENED = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:[a-z][a-z\d+.-]{0,20}:\/\/|www\.)${LINK_PART}+`,
  'giu',
);
const LABEL = String.raw`[\p{L}\p{N}][\p{L}\p{N}-]{0,62}`;
const NAMED = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?<![\p{L}\p{N}][.-])(?<name>(?:${LABEL}\.)+(?:xn--[a-z\d-]+|\p{L}{2,}))(?![\p{L}\p{N}])(?<rest>(?::\d+)?[/?#]${LINK_PART}*)?`,
  'giu',
);
/** They end the sentence, and not the link. */
const AFTER_LINK = /(?<![).,;:!?\]…*_])[).,;:!?\]…*_]+$/u;

/** What a browser opens as it stands there. */
export function openedLinksIn(text: string): Contact<'link'>[] {
  return Array.from(text.matchAll(OPENED), (match) => linkAt(match.index, match[0], false));
}

/** Without what tells a browser that it is one. Mailboxes have to be taken out before. */
export function namedLinksIn(text: string): Contact<'link'>[] {
  return [...text.matchAll(NAMED)].flatMap((match) => {
    const { name = '', rest = '' } = match.groups ?? {};
    const labels = name.split('.').slice(1);
    // Any of them, so that nobody can hide an ending behind something that is none.
    const known = labels.filter((label) => isEnding(label));
    if (known.length === 0) {
      return [];
    }
    const isUnsure = rest === '' && known.every((label) => mayBeginSentence(label));
    return [linkAt(match.index, match[0], isUnsure)];
  });
}

function linkAt(start: number, found: string, isUnsure: boolean): Contact<'link'> {
  const written = found.replace(AFTER_LINK, '');
  return {
    kind: 'link',
    value: destinationOf(written),
    start,
    end: start + written.length,
    isUnsure,
  };
}

/** The last two are for examples and tests. */
const ENDINGS = new Set([...endings, 'example', 'test']);
/** Nobody begins a sentence with these. */
const NO_WORDS = new Set(['com', 'net', 'org', 'info', 'biz', 'ro', 'eu']);

function isEnding(label: string): boolean {
  const ending = label.toLowerCase();
  return ENDINGS.has(ending) || ending.startsWith('xn--');
}

function mayBeginSentence(label: string): boolean {
  return /^\p{Lu}\p{Ll}/u.test(label) && !NO_WORDS.has(label.toLowerCase());
}

const SCHEME = /^[a-z][a-z\d+.-]*:\/\//iu;

/** The same for every way to write it. What opens another program, or names somebody before the host, stays as it is. */
export function destinationOf(link: string): string {
  const url = URL.parse(SCHEME.test(link) ? link : `https://${link}`);
  if (!url || !/^https?:$/u.test(url.protocol) || `${url.username}${url.password}` !== '') {
    return link.toLowerCase();
  }
  const { host, pathname, search, hash } = url;
  const name = host.replace(/^www\./u, '').replace(/\.$/u, '');
  return `${name}${pathname.replace(/\/$/u, '')}${search}${hash}`;
}

/** The host of such a place. */
export function hostOf(place: string): string {
  return place.split(/[/?#]/u, 1).join('');
}

const CODES = /(?:%[\da-f]{2})+/giu;
const HEX = 16;

/** In the place of each + that a link has as %2B, so it stands for no space. */
const PLUS = '\uE000';
/** A + that stands for a space: before a 0, behind a country, or between two groups. A whole number has more digits. */
const SPACES =
  /\+(?=0)|(?<=\uE000\d{1,3})\+|(?<=\d\)?(?:\+[.·•-]?)?)\+(?=[+./·•-]{0,2}\(?\d{1,8}(?!\d))/gu;

/**
 * All behind the host, in every way that somebody can read it. A + is a space, or it begins the number of a country.
 * Before the question mark it is also just itself, as for a browser.
 */
export function pathOf(link: string): string {
  const path = behindHost(link);
  const marked = path.replaceAll(/%2b/giu, PLUS);
  const asked = marked.search(/\?|$/u);
  return [
    decoded(marked.slice(0, asked)).replaceAll(PLUS, '+'),
    decoded(marked).replaceAll(SPACES, ' ').replaceAll(PLUS, '+'),
    decoded(path.replaceAll('+', ' ')),
    decoded(path.replaceAll('++', ` ${PLUS}`).replaceAll('+', ' ').replaceAll(PLUS, '+')),
  ].join('\n');
}

const UNTIL_PATH = /^(?:[a-z][a-z\d+.-]*:\/\/)?[^/?#\\]*/iu;

/** The link without its path, so to the start page. */
export function withoutPath(link: string): string {
  return UNTIL_PATH.exec(withPlainSigns(link))?.[0] ?? '';
}

function behindHost(link: string): string {
  return withPlainSigns(link).replace(UNTIL_PATH, '');
}

function decoded(path: string): string {
  return path.replaceAll(CODES, (codes) => {
    const bytes = codes.split('%').slice(1);
    return new TextDecoder().decode(Uint8Array.from(bytes, (byte) => Number.parseInt(byte, HEX)));
  });
}

/** Whether a browser goes back in it, as in /a/../b. So it opens another page than the one that stands there. */
export function hasDetour(link: string): boolean {
  return /^[^?#]*[/\\](?:\.|%2e){1,2}(?:[/\\?#]|$)/iu.test(behindHost(link));
}
