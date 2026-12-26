// What a new site starts with. Everything can be changed later, so only what nobody can guess is asked for.
import type { SiteSettings } from '@website-assistant/core';
import { fold } from '@website-assistant/core/fold';
import { DEFAULT_LOOK } from '@website-assistant/core/look/choices';
import { type Choice, keyProblems } from '../ai/ai-data.ts';
import { MESSAGES } from '../messages/messages.ts';

const MAX_ID = 40;
const OTHERS = /[^a-z0-9]+/gu;
const OUTER = /^-+|-+$/gu;
const RETENTION_DAYS = 30;
const CAPS = { month: 10, day: 1, warnAt: 80 };

/** The name of the site in addresses, such as `atelierul-lin`. */
export function idFrom(name: string): string {
  const id = fold(name).replaceAll(OTHERS, '-').slice(0, MAX_ID).replaceAll(OUTER, '');
  // A name in other letters leaves nothing of itself.
  return id || 'site';
}

/** The first model that has its key, with the one that checks it best. */
export function firstModels({ models, keys }: Choice): SiteSettings['models'] | null {
  const ready = models.find(({ id }) => keyProblems({ models, keys }, [id]).length === 0);
  const first = ready ?? models[0];
  return first ? { writer: first.id, judge: first.judge } : null;
}

export function firstSettings({
  name,
  origin,
  locale,
  models,
}: Pick<SiteSettings, 'name' | 'locale' | 'models'> & {
  origin: string;
}): SiteSettings {
  const own = MESSAGES[locale].newSite;
  return {
    format: 1,
    name,
    locale,
    texts: {
      [locale]: {
        scope: own.scope(name),
        suggestions: [],
        fallback: own.fallback,
        greeting: null,
        button: null,
        field: null,
      },
    },
    origins: [origin],
    contacts: [],
    privacyUrl: null,
    look: DEFAULT_LOOK,
    retentionDays: RETENTION_DAYS,
    models,
    caps: CAPS,
  };
}
