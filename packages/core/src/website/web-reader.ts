import type { PageState } from '../shared/values.ts';

/** The words of a page as plain text. A line with "#" in front is a heading, and a line with "-" is part of a list. */
interface PageText {
  title: string;
  body: string;
  /** The address that the page calls its own, when it is another one. It can be on any website. */
  sameAs: string | null;
}

interface Found {
  links: string[];
  /** The page needs a browser, and that could not show it now. So a longer text from before says more. */
  isPartial?: true;
}

/** What came of reading a page. `links` are all addresses that it leads to, on any website. */
export type PageRead =
  | (PageText & Found & { state: 'read' })
  | { state: 'moved'; to: string }
  /** It can be there without a word for us, and still lead to others. */
  | (Found & { state: 'no text' })
  | { state: 'not allowed'; links: string[] }
  | { state: Extract<PageState, 'missing' | 'refused' | 'failed' | 'not a page' | 'too large'> };

/** The pages that a website names itself, on any website. */
export interface Listed {
  pages: string[];
  /** False when it names more, or when some of its lists could not be read. */
  isWhole: boolean;
}

/** One look at a website. It asks only once what the website lets nobody read. */
export interface Visit {
  listed: (address: string) => Promise<Listed>;
  /** Whether the website lets us read this page, by its rules. True when nobody can tell now. */
  allows: (url: string) => Promise<boolean>;
  /**
   * One request, besides the one for the rules, and a browser for a page that needs one. Never throws because of the page.
   * The start page is the one where the contact details around every page count.
   */
  read: (url: string, isStart: boolean) => Promise<PageRead>;
}

/** Reads public pages. Whoever makes one takes care that it cannot reach a private network. */
export interface WebReader {
  visit: () => Visit;
}
