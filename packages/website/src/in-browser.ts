// Many websites write their text only in the browser, with scripts. Without one, their pages are almost empty.
import type { PageRead } from '@website-assistant/core';
import { pageAddress } from '@website-assistant/core/website-address';

/** What a browser shows at an address, after the scripts of the page. */
type Opened =
  /** `url` is where the page came from in the end. */
  | { state: 'open'; url: string; html: string }
  /** Not this page. Another try would not help. */
  | { state: 'unable' }
  /** Not now. */
  | { state: 'busy' };

/** Never throws because of the page. */
export type OpenPage = (url: string) => Promise<Opened>;

/** In letters. Few pages say all in less, and to open one of those in vain costs only seconds. */
const ENOUGH = 500;

export function isAlmostEmpty(page: PageRead): boolean {
  return (page.state === 'read' || page.state === 'no text') && lettersOf(page) < ENOUGH;
}

/** The page as a browser shows it. `plain` is what it says without one, and `read` takes the text out of a page. */
export async function openedPage(
  url: string,
  plain: PageRead,
  { openPage, read }: { openPage: OpenPage; read: (html: string) => PageRead },
): Promise<PageRead> {
  const opened = await openPage(url);
  switch (opened.state) {
    case 'busy': {
      // Then the page keeps its last text, which can say much more than what is there without a browser.
      return { state: 'failed' };
    }
    case 'unable': {
      return plain;
    }
    case 'open': {
      return pageAddress(opened.url) === pageAddress(url)
        ? fuller(plain, read(opened.html))
        : { state: 'moved', to: opened.url };
    }
  }
}

/** A page can also lose its text in a browser, such as when it wants an answer first. */
function fuller(plain: PageRead, shown: PageRead): PageRead {
  return isAlmostEmpty(shown) && lettersOf(shown) < lettersOf(plain) ? plain : shown;
}

function lettersOf(page: PageRead): number {
  return page.state === 'read' ? page.body.length : 0;
}
