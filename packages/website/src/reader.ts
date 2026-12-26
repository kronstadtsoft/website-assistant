// Reads the public pages of a website with plain requests. Only a page that is almost empty is opened in a browser too.
import type { PageRead, Visit, WebReader } from '@website-assistant/core';
import { pageAddress } from '@website-assistant/core/website-address';
import { Errand, isLocal } from './errand.ts';
import type { Fetched, Wanted } from './fetching.ts';
import { pageOf } from './html/page.ts';
import { isAlmostEmpty, type OpenPage, openedPage } from './in-browser.ts';
import { type Rules, rulesOf, wishesIn } from './rules.ts';
import { pagesIn } from './sitemap.ts';

/** How large its text and its parts may be is limited apart from this. The rest is often data for scripts. */
const MOST_BYTES = 5_000_000;
const PAGE: Wanted = {
  types: new Set(['text/html', 'application/xhtml+xml']),
  mostBytes: MOST_BYTES,
};
/** Lists call themselves many things, above all when they are packed. */
const LIST: Wanted = { types: null, mostBytes: MOST_BYTES };

/** Without `openPage` there is no browser. */
export function createWebReader(
  fetch: typeof globalThis.fetch,
  openPage: OpenPage | null = null,
): WebReader {
  return {
    visit(): Visit {
      const known = new Map<string, Promise<Rules | null>>();
      async function rulesFor(url: string, errand: Errand): Promise<Rules | null> {
        const { origin } = new URL(url);
        const before = known.get(origin);
        if (before) {
          return before;
        }
        const asked = rulesOf(origin, errand);
        known.set(origin, asked);
        const rules = await asked;
        if (rules === null && errand.isOver) {
          // Nobody asked to the end, so the next errand does.
          known.delete(origin);
        }
        return rules;
      }

      /** All that is not one of the rules is asked for here. */
      async function ask(url: string, wanted: Wanted, errand: Errand): Promise<Fetched> {
        const rules = await rulesFor(url, errand);
        if (!rules) {
          // A website whose rules cannot be read now may not want to be read.
          return { ok: false, problem: { state: 'failed' } };
        }
        return rules.allows(url)
          ? errand.ask(url, wanted)
          : { ok: false, problem: { state: 'not allowed', links: [] } };
      }

      return {
        async listed(address) {
          const errand = new Errand(fetch, address);
          const rules = await rulesFor(address, errand);
          const usual = new URL('/sitemap.xml', address).href;
          return pagesIn({ named: rules?.lists ?? [], usual }, async (url) =>
            ask(url, LIST, errand),
          );
        },
        async allows(url) {
          const rules = await rulesFor(url, new Errand(fetch, url));
          return rules?.allows(url) ?? true;
        },
        async read(url, isStart) {
          const fetched = await ask(url, PAGE, new Errand(fetch, url));
          const plain = resultOf(fetched, url, isStart);
          // What runs on this computer is for nobody else, and a page can send its browser anywhere.
          if (!openPage || !fetched.ok || !isAlmostEmpty(plain) || isLocal(url)) {
            return plain;
          }
          const read = (text: string): PageRead => resultOf({ ...fetched, text }, url, isStart);
          return openedPage(url, plain, { openPage, read });
        },
      };
    },
  };
}

function resultOf(fetched: Fetched, url: string, isStart: boolean): PageRead {
  if (!fetched.ok) {
    return isLoop(fetched.problem, url) ? { state: 'failed' } : fetched.problem;
  }
  const page = pageOf(fetched.text, url, isStart);
  if (page === null) {
    return { state: 'too large' };
  }
  const inHeaders = wishesIn(fetched.headers.get('x-robots-tag') ?? '');
  const wishes = new Set([...page.wishes, ...inHeaders]);
  const links = wishes.has('nofollow') || wishes.has('none') ? [] : page.links;
  if (wishes.has('noindex') || wishes.has('none')) {
    return { state: 'not allowed', links };
  }
  const { title, body, sameAs } = page;
  return body === '' ? { state: 'no text', links } : { state: 'read', title, body, sameAs, links };
}

/** It moved to an address that is the same page for us, so nobody would get any further. */
function isLoop(problem: PageRead, url: string): boolean {
  return problem.state === 'moved' && pageAddress(problem.to) === pageAddress(url);
}
