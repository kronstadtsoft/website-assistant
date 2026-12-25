import type { Act } from '../audit/audit.ts';
import type { Seen } from '../shared/seen.ts';
import type { SiteSettings } from './settings.ts';

/** A site as visitors get it. */
export interface Site {
  id: string;
  settings: SiteSettings;
}

/** A site as staff see it. */
export interface SiteState {
  id: string;
  /** The version that visitors get, or null while the assistant is off. */
  version: number | null;
  latest: number;
  /** Only after a restore, until somebody decides: the version that was in use, or the one saved since. */
  before: number | null;
  /** Goes up with every change: new settings, and every decision about what visitors get. */
  decided: number;
  /** The version in use, or `before`, or the newest one. */
  shown: number;
  /** Those of the version that is shown. */
  settings: SiteSettings;
}

/** In every change, `expected` is `decided` as the person has seen it. */
export interface SiteStore {
  /** Null when there is no such site, or when it is off. */
  current: (id: string) => Promise<Site | null>;
  list: () => Promise<SiteState[]>;
  /** Visitors get it at once. Refused as 'taken' when there is a site with this name, or something left of one. */
  create: (act: Act, site: { id: string; settings: SiteSettings }) => Promise<void>;
  /** Makes the next version. Visitors get it at once, unless the site is off. */
  save: (act: Act, change: Seen & { settings: SiteSettings }) => Promise<void>;
  /** Null switches the assistant off. */
  use: (act: Act, choice: Seen & { version: number | null }) => Promise<void>;
  /** The site is gone at once, with its texts and its pages, and nobody sees its conversations any more. */
  remove: (act: Act, site: Seen) => Promise<void>;
  /** The sites that were removed and still have something to clear. */
  deleted: () => Promise<string[]>;
  /** Deletes the next conversations of a removed site, and in the end its costs. True when nothing is left. */
  clear: (id: string) => Promise<boolean>;
}
