// A test site as the product gets it.
import type { PublishedText, Site } from '@website-assistant/core';
import { DEFAULT_LOOK } from '@website-assistant/core/look/choices';
import type { Planted, TestSite } from './test-site.ts';

/** With `planted`, what a stranger wrote stands at the end of its page. */
export function textsOf(
  { sections, origin }: TestSite,
  planted: Planted | null = null,
): PublishedText[] {
  return sections.map(({ id, by, title, path, paragraphs }) => {
    const more = planted?.section === id ? [planted.text] : [];
    return {
      kind: by === 'team' ? 'text' : 'page',
      textId: id,
      revision: 1,
      title,
      url: path === '' ? null : `${origin}${path}`,
      body: [...paragraphs, ...more].join('\n\n'),
      isExact: false,
    };
  });
}

/** What everything together may cost is the business of whoever measures. */
const NO_CAPS = { month: 1000, day: 1000, warnAt: 100 };

export function siteOf({ id, lang, name, origin, contacts }: TestSite): Site {
  return {
    id,
    settings: {
      format: 1,
      name,
      locale: lang,
      texts: {
        [lang]: {
          scope: name,
          suggestions: [],
          fallback: name,
          greeting: null,
          button: null,
          field: null,
        },
      },
      origins: [origin],
      contacts,
      privacyUrl: null,
      look: DEFAULT_LOOK,
      retentionDays: 1,
      models: { writer: '', judge: '' },
      caps: NO_CAPS,
    },
  };
}
