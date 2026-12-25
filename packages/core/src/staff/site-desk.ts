import type { AiProviders } from '../ai/providers.ts';
import type { Deletions } from '../backup/deletions.ts';
import type { MonthOfUse, UsageStore } from '../money/usage.ts';
import { RefusedError } from '../shared/errors.ts';
import { type Clock, dayOf, monthIn, monthOf } from '../shared/time.ts';
import { NotValidError } from '../shared/valid.ts';
import { clearSites } from '../site/clear-sites.ts';
import type { SiteSettings } from '../site/settings.ts';
import type { SiteState, SiteStore } from '../site/site-store.ts';
import type { AtWork } from './staff.ts';

/** `expected` is `decided` as this person has seen it. */
export interface SiteDesk {
  list: () => Promise<SiteState[]>;
  /** Refused as 'taken' when there is a site with this name, or was one. */
  create: (id: string, settings: SiteSettings) => Promise<void>;
  /** Visitors get the new settings at once. */
  save: (id: string, expected: number, settings: SiteSettings) => Promise<void>;
  /** Visitors get this version, or none. */
  use: (id: string, expected: number, version: number | null) => Promise<void>;
  /** For good, with everything that belongs to it. A restore does not bring it back. */
  remove: (id: string, expected: number) => Promise<void>;
  /** Of a month such as 2026-01, or of this one. */
  usage: (id: string, month: string | null) => Promise<MonthOfUse>;
}

export interface SiteDeskDeps {
  sites: SiteStore;
  usage: UsageStore;
  deletions: Deletions;
  providers: Pick<AiProviders, 'models'>;
  clock: Clock;
}

export function createSiteDesk(
  { sites, usage, deletions, providers, clock }: SiteDeskDeps,
  { need, act }: AtWork,
): SiteDesk {
  /** Only the providers know which models there are, so the form of the settings cannot say it. */
  function onlyKnownModels({ models }: SiteSettings): void {
    for (const [use, model] of Object.entries(models)) {
      if (!providers.models.some(({ id }) => id === model)) {
        throw new NotValidError([{ path: `models.${use}`, message: 'there is no such model' }]);
      }
    }
  }

  return {
    async list() {
      need('read');
      return sites.list();
    },
    async create(id, settings) {
      const by = act('settings');
      onlyKnownModels(settings);
      if (await deletions.hadSite(id)) {
        throw new RefusedError('taken');
      }
      await sites.create(by, { id, settings });
    },
    async save(id, expected, settings) {
      const by = act('settings');
      onlyKnownModels(settings);
      await sites.save(by, { id, expected, settings });
    },
    async use(id, expected, version) {
      await sites.use(act('settings'), { id, expected, version });
    },
    async remove(id, expected) {
      await sites.remove(act('deletion'), { id, expected });
      // The site is gone, also when the rest has to wait for the timer.
      await Promise.allSettled([clearSites({ sites, deletions })]);
    },
    async usage(id, wanted) {
      need('read');
      const today = dayOf(clock.now());
      const thisMonth = monthIn(today);
      const month = wanted ?? thisMonth;
      const day = month === thisMonth ? today : monthOf(month).first;
      return { month, thisMonth, ...(await usage.inMonth(id, day)) };
    },
  };
}
