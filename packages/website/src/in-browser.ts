// Many websites write their text only in the browser, with scripts. Without one, their pages are almost empty.
import type { PageRead } from '@website-assistant/core';

/** What a browser shows at an address, after the scripts of the page. */
interface Opened {
  html: string;
  /** Where the page came from in the end. Null when it was not ready in time, because then nobody knows. */
  url: string | null;
}

/** Throws when it cannot, now or ever. */
export type OpenPage = (url: string) => Promise<Opened>;

type WithText = Extract<PageRead, { state: 'read' | 'no text' }>;

/** In letters. Few pages say all in less, and to open one of those in vain costs only seconds. */
const ENOUGH = 500;
/** So many times longer is clearly more. */
const CLEARLY = 2;

export function isAlmostEmpty(page: PageRead): page is WithText {
  return isWithText(page) && lettersOf(page) < ENOUGH;
}

/** The page as a browser shows it. `plain` is what it says without one, and `read` takes the text out of a page. */
export async function openedPage(
  url: string,
  plain: WithText,
  { openPage, read }: { openPage: OpenPage; read: (html: string) => PageRead },
): Promise<PageRead> {
  let opened: Opened;
  try {
    opened = await openPage(url);
  } catch {
    return { ...plain, isPartial: true };
  }
  if (opened.url !== null && !isSamePage(opened.url, url)) {
    return { state: 'moved', to: opened.url };
  }
  const shown = read(opened.html);
  if (shown.state === 'too large') {
    return { ...plain, isPartial: true };
  }
  return isWithText(shown) ? both(plain, shown, opened.url !== null) : shown;
}

/** The longer text, with the links of both. */
function both(plain: WithText, shown: WithText, isReady: boolean): PageRead {
  const [before, after] = [lettersOf(plain), lettersOf(shown)];
  const page = before > after ? plain : shown;
  // A browser that shows less than there was, or nothing at all, had some trouble.
  const isPartial = before >= CLEARLY * after || !isReady;
  const links = [...new Set([...plain.links, ...shown.links])];
  return { ...page, links, ...(isPartial && { isPartial }) };
}

/** Scripts often add something behind the address, or a slash. */
function isSamePage(shown: string, asked: string): boolean {
  const [one, other] = [new URL(shown), new URL(asked)];
  return (
    placeOf(one) === placeOf(other) &&
    [...other.searchParams].every(([name, value]) => one.searchParams.getAll(name).includes(value))
  );
}

function placeOf({ origin, pathname }: URL): string {
  return `${origin}${pathname.replace(/\/$/u, '')}`;
}

function isWithText(page: PageRead): page is WithText {
  return page.state === 'read' || page.state === 'no text';
}

function lettersOf(page: WithText): number {
  return page.state === 'read' ? page.body.length : 0;
}
