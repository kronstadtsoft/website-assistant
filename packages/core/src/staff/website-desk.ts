import { found } from '../shared/errors.ts';
import type { Clock } from '../shared/time.ts';
import type { WebsiteSettings } from '../website/settings.ts';
import type { PageInfo, WebsiteState, WebsiteStore, WholePage } from '../website/website-store.ts';
import type { AtWork } from './staff.ts';

/** The website of a site, which the assistant reads by itself. */
export interface WebsiteDesk {
  read: (site: string) => Promise<WebsiteState>;
  /** Every page that was found on it. */
  pages: (site: string) => Promise<PageInfo[]>;
  /** A page with its text, as the assistant sees it. */
  page: (id: string) => Promise<WholePage>;
  /** `expected` is `saved` as this person has seen it. Without settings, no website is read any more. */
  save: (site: string, expected: number, settings: WebsiteSettings | null) => Promise<void>;
  /** Only the website that this person has seen. */
  readNow: (site: string, expected: number) => Promise<void>;
}

export function createWebsiteDesk(
  { websites, clock }: { websites: WebsiteStore; clock: Clock },
  { need, act }: AtWork,
): WebsiteDesk {
  return {
    async read(site) {
      need('read');
      return found(await websites.read(site, clock.now()));
    },
    async pages(site) {
      need('read');
      return websites.pages(site, clock.now());
    },
    async page(id) {
      need('read');
      return found(await websites.page(id, clock.now()));
    },
    async save(site, expected, settings) {
      await websites.save(act('knowledge'), { site, expected, settings });
    },
    async readNow(site, expected) {
      await websites.readNow(act('knowledge'), { site, expected });
    },
  };
}
