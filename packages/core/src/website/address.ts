// Which addresses belong to a website, and one way to write each of them.
import { MAX_WEBSITE, originOf } from '../shared/values.ts';

/** Longer ones are made by machines for machines. */
const MAX_LETTERS = 1000;
/** As it is written, with what advertising adds to it. One that a stranger left in a comment can be endless. */
const MAX_WRITTEN = 2000;

/** What advertising adds to an address. The page is the same without it. */
const TRACKING =
  /^(?:utm_\w+|fbclid|gclid|gbraid|wbraid|msclkid|mc_[ce]id|_ga|_gl|igshid|srsltid)$/iu;

/** Files without words. */
const NOT_TEXT =
  /\.(?:avif|bmp|css|dmg|eot|exe|gif|gz|heic|ico|jpe?g|js|json|m4a|mov|mp3|mp4|png|rar|rss|svg|tiff?|wav|webm|webp|woff2?|xml|zip)$/iu;
/** The name of a file that is a web page. */
const PAGE_FILE = /\/[^/]*\.(?:aspx?|cfm|jsp|php\d?|[sx]?html?)$/iu;
/** Other files, such as a price list in a PDF. Staff should see that the assistant cannot read them. */
const DOCUMENT = /\.[a-z][a-z\d]{1,3}$/iu;
/** Letters that mean the same with and without a code. */
const NEEDS_NO_CODE = /%(?:2[de]|3\d|[46][1-9a-f]|[57][\da]|5f|7e)/giu;

/** What is read first when a website has more pages than fit. */
export const RANK = {
  start: 0,
  /** The start page leads there. */
  near: 1,
  far: 2,
  /** A file, or one of many views of the same list. */
  last: 3,
} as const;
export type Rank = (typeof RANK)[keyof typeof RANK];

/** A page of the website that nobody has read yet. */
export interface FoundPage {
  url: string;
  rank: Rank;
}

/** Where a link leads, exactly as it is written. Null when nobody may ask there. */
export function webAddress(link: string, base?: string): string | null {
  return openAddress(link, base)?.href ?? null;
}

/** The same page always gets the same address. Null when there cannot be a page. */
export function pageAddress(link: string, base?: string): string | null {
  const url = openAddress(link, base);
  if (url === null) {
    return null;
  }
  const asked = [...url.searchParams];
  const wanted = asked.filter(([name]) => !TRACKING.test(name));
  if (wanted.length < asked.length) {
    url.search = new URLSearchParams(wanted).toString();
  }
  const address = url.href
    // A star means something else in a rule about pages.
    .replaceAll('*', '%2A')
    .replaceAll(NEEDS_NO_CODE, (code) => decodeURIComponent(code))
    .replaceAll(/%[\da-f]{2}/giu, (code) => code.toUpperCase());
  return address.length <= MAX_LETTERS ? address : null;
}

function openAddress(link: string, base?: string): URL | null {
  if (link.length > MAX_WRITTEN || link.trim() === '' || !URL.canParse(link, base)) {
    return null;
  }
  const url = new URL(link, base);
  // Others, such as "blob:", can hold a web address and lead to none.
  if (!/^https?:$/u.test(url.protocol)) {
    return null;
  }
  url.hash = '';
  if (url.protocol === 'http:' && originOf(url.href) === null) {
    url.protocol = 'https:';
  }
  const isOpen = originOf(url.href) !== null && url.username === '' && url.password === '';
  return isOpen ? url : null;
}

/** Those of the links that lead to a page of the website with this address, each once. */
export function pagesUnder(address: string, links: readonly string[], rank: Rank): FoundPage[] {
  const pages = links.flatMap((link) => pageAddress(link) ?? []);
  return [...new Set(pages)]
    .filter((page) => isUnder(address, page))
    .map((page) => ({ url: page, rank: isLast(page, rank) ? RANK.last : rank }));
}

/** The other page that a page names as its original. Some websites name their start page on every page by mistake. */
export function originalOf(page: string, named: string | null, address: string): string | null {
  const [other] = named === null ? [] : pagesUnder(address, [named], RANK.far);
  const mistakes = new Set(['/', pathOf(address), pathOf(page)]);
  return other && !mistakes.has(pathOf(other.url)) ? other.url : null;
}

/** What stands behind the website in the address of a page. */
export function pathIn(address: string): string {
  const { pathname, search } = new URL(address);
  return `${pathname}${search}`;
}

/** The same behind the name of the website. So everybody sees that it is an address, also who looks for links in it. */
export function placeIn(address: string): string {
  return `${new URL(address).host}${pathIn(address)}`.replace(/\/$/u, '');
}

/** The path of a page, for comparing: `/menu` and `/menu/` are the same. */
export function pathOf(address: string): string {
  return withSlash(pathIn(address));
}

function withSlash(path: string): string {
  return path.replace(/^(?<folder>[^?]*[^?/])(?=\?|$)/u, '$<folder>/');
}

/** The address of a website as staff type it. Null when there cannot be one, or when it is a picture. */
export function websiteIn(text: string): string | null {
  const address = pageAddress(text.trim());
  const isWebsite = address !== null && isUnder(address, address);
  return isWebsite && address.length <= MAX_WEBSITE.address ? address : null;
}

/**
 * A rule about pages: `/cart` is one page, `/blog/*` is all that begins like this, and `/cart?*` is the page in its
 * other views. People write letters that an address holds in another form, and a slash at the end that says nothing.
 * Null when it names no pages.
 */
export function ruleIn(text: string): string | null {
  const { before, end } = partsOfRule(text);
  const isPath = /^\/(?!\/)[^*]*$/u.test(before);
  const address = isPath ? pageAddress(`https://example.com${before}`) : null;
  if (address === null) {
    return null;
  }
  const { pathname, search } = new URL(address);
  const isFolder = search === '' && end === '*';
  const path = isFolder ? pathname : pathname.replace(/(?<=[^/])\/$/u, '');
  const rule = `${path}${search}${end}`;
  return pathname.startsWith('//') || rule.length > MAX_WEBSITE.address ? null : rule;
}

/** The same as staff type it. People also copy whole addresses of the website. */
export function ruleFor(website: string, text: string): string | null {
  const { before, end } = partsOfRule(text);
  if (!/^https?:/iu.test(before)) {
    return ruleIn(text);
  }
  const [site, page] = [websiteIn(website), pageAddress(before)];
  const isOfSite = site !== null && page !== null && isUnder(site, page);
  return isOfSite ? ruleIn(`${pathIn(page)}${end}`) : null;
}

/** An address does not keep a question mark without anything behind it, so the end is taken off first. */
function partsOfRule(text: string): { before: string; end: string } {
  const { before = '', end = '' } =
    /^(?<before>.*?)(?<end>\?\*|\*?)$/su.exec(text.trim())?.groups ?? {};
  return { before, end };
}

/** What a rule says: all pages whose path begins like this, or the one page with this path. */
export function ruleOf(rule: string): { path: string; isStart: boolean } {
  const isStart = rule.endsWith('*');
  const path = isStart ? rule.slice(0, -1) : rule;
  return { isStart, path: isStart && !path.includes('?') ? path : withSlash(path) };
}

/** Whether one of the rules is about this page. */
export function isLeftOut(rules: readonly string[], url: string): boolean {
  const page = pathOf(url);
  return rules.some((rule) => {
    const { path, isStart } = ruleOf(rule);
    return isStart ? page.startsWith(path) : page === path;
  });
}

/** Whether a page belongs to the website with this address. */
export function isUnder(address: string, page: string): boolean {
  const { folder } = placeOf(address);
  return (
    isSameSite(address, page) &&
    pathOf(page).startsWith(folder) &&
    !NOT_TEXT.test(new URL(page).pathname)
  );
}

/** Whether both are on the same host. */
export function isSameSite(one: string, other: string): boolean {
  const { origin } = new URL(other);
  return placeOf(one).origins.includes(origin);
}

/** Where the pages of a website lie. A database asks for the same as `isUnder`. */
export function placeOf(address: string): {
  /** A website answers with and without "www". */
  origins: string[];
  /** What the paths of its pages begin with, as `pathOf` writes them. */
  folder: string;
} {
  const { host, pathname, protocol } = new URL(address);
  const name = host.replace(/^www\./u, '');
  return {
    origins: [`${protocol}//${name}`, `${protocol}//www.${name}`],
    // The start page can be a file, such as /ro/index.html. The website is then all that lies beside it.
    folder: pathname.replace(PAGE_FILE, '/').replace(/\/?$/u, '/'),
  };
}

function isLast(page: string, rank: Rank): boolean {
  const { pathname, search } = new URL(page);
  const isDocument = DOCUMENT.test(pathname) && !PAGE_FILE.test(pathname);
  return rank !== RANK.start && (search !== '' || isDocument);
}
