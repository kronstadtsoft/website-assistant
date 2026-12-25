import type { Act } from '../audit/audit.ts';
import type { PageState } from '../shared/values.ts';
import type { WebsiteSettings } from './settings.ts';

/** The website of a site, and how reading it goes. */
export interface WebsiteState {
  /** Null when the assistant reads no website. */
  settings: WebsiteSettings | null;
  /** Goes up with every change of the settings. */
  saved: number;
  /** It is being read, or it will be as soon as the timer comes. */
  isAtWork: boolean;
  /** When it is read again. */
  nextAt: number;
  /** Since when it is being read now. */
  beganAt: number | null;
  /** When something of its pages may last have changed. */
  workedAt: number | null;
  /** When it was last read to the end. */
  readAt: number | null;
  /** Since when nothing of it can be read. */
  failingSince: number | null;
  /** How many pages the last reading left out because there were too many. */
  skipped: number;
  /** Whether visitors are answered from any of its pages. */
  isUsed: boolean;
}

/** A page as staff see it in the list. */
export interface PageInfo {
  id: string;
  url: string;
  /** What came of the last try. */
  state: PageState;
  /** Null when visitors are not answered from this page. A text stays for a while when the page cannot be read again. */
  title: string | null;
  /** When its text last became another one. */
  changedAt: number | null;
}

export interface WholePage extends PageInfo {
  site: string;
  /** When the text was last read. */
  readAt: number | null;
  body: string | null;
}

export interface WebsiteStore {
  /** Null when there is no such site. */
  read: (site: string, now: number) => Promise<WebsiteState | null>;
  /** Every page that was found. */
  pages: (site: string, now: number) => Promise<PageInfo[]>;
  page: (id: string, now: number) => Promise<WholePage | null>;
  /**
   * The next reading begins at once. Visitors get nothing any more from the pages that are left out now. Those of an
   * earlier address stay until the new one was read. With null, all pages are deleted. `expected` is `saved` as the
   * person has seen it.
   */
  save: (
    act: Act,
    change: { site: string; expected: number; settings: WebsiteSettings | null },
  ) => Promise<void>;
  /** The next reading begins at once. `expected` is the same as in `save`. */
  readNow: (act: Act, which: { site: string; expected: number }) => Promise<void>;
  /** The sites whose website cannot be read, and since when. */
  failing: () => Promise<{ site: string; since: number }[]>;
  /** Deletes the texts whose time is over. Returns how many. */
  expire: (now: number) => Promise<number>;
}
