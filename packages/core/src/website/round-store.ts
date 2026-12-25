import type { PageState } from '../shared/values.ts';
import type { FoundPage } from './address.ts';
import type { WebsiteSettings } from './settings.ts';

/**
 * How far somebody got with the list of pages that the website itself has: a run set out to read it for the first time,
 * it cannot be read to the end, or all of it is known.
 */
export type Listing = 'tried' | 'broken' | 'whole';

/** One reading of a whole website. It takes many runs of the timer when there are many pages. */
export interface Round {
  /** The run that has it now. */
  run: string;
  site: string;
  /** Goes up with every round of this website. */
  number: number;
  settings: WebsiteSettings;
  beganAt: number;
  /** Null when no run has looked for it. */
  list: Listing | null;
}

export interface PageToRead extends FoundPage {
  id: string;
}

/** What came of the last try to read a page. */
export type Result = Exclude<PageState, 'left out'>;

/** What is known about a page. The numbers are rounds. */
export interface KnownPage extends PageToRead {
  state: Result;
  /** The last one in which it was on the website. */
  found: number;
  /** The last one in which a run set out to read it. */
  tried: number;
  /** How often a run set out to read it since something last came of it. */
  tries: number;
  /** The last one in which something came of it. */
  done: number;
  /** The text that visitors are answered from. Null when they get nothing of this page. */
  text: { title: string; hash: string; letters: number } | null;
}

/** `hash` tells whether a text is another one than before. */
export interface NewText {
  title: string;
  body: string;
  hash: string;
}

/** What came of reading a page. */
export interface ReadPage {
  id: string;
  state: Result;
  /** What visitors get of it now: this, nothing any more, or the old text for as long as it may be used. */
  text: NewText | 'none' | 'old';
  at: number;
  /** Until then the text can be used, if nobody can read the page again. */
  usedUntil: number;
}

/**
 * Keeps the rounds. What happens in them is decided by whoever reads. Only the run that took a round can change it. All
 * that it does is refused as 'changed' when it does not have the round any more: another run took it after `until`, or
 * staff changed the settings.
 */
export interface RoundStore {
  /**
   * A website whose reading is due or is not finished, and which no other run has until `until`. The one that waited
   * longest comes first. 'busy' when other runs have all of them, and null when there is none or a backup is restored.
   */
  take: (run: string, now: number, until: number) => Promise<Round | 'busy' | null>;
  /** All pages of the website, also those that are not there any more and still have a text. */
  pages: (site: string, now: number) => Promise<KnownPage[]>;
  /** Notes what the website lists itself, or before that the start page alone. */
  begin: (round: Round, begun: { found: PageToRead[]; list: Listing }) => Promise<void>;
  /** Before these pages are read, so that a page on which runs break off does not stop the round for ever. */
  try: (round: Round, ids: string[]) => Promise<void>;
  /** `found` are the pages that it leads to. The texts of `outdated` go to make room. */
  save: (
    round: Round,
    page: ReadPage,
    more: { found: PageToRead[]; outdated: string[] },
  ) => Promise<void>;
  /** The next run goes on with it. */
  leave: (round: Round, now: number) => Promise<void>;
  end: (round: Round, end: EndOfRound) => Promise<void>;
}

export interface EndOfRound {
  now: number;
  /** When the next one begins. */
  nextAt: number;
  /** False when nothing of the website could be read. */
  wentWell: boolean;
  /** How many pages were found and not read, because there are too many. */
  skipped: number;
  /** The pages that are not on the website any more. */
  gone: string[];
}
