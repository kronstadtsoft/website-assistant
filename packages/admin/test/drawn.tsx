// Draws a page of the panel as an owner finds it, out of what the server has answered. This needs no browser.

import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import type { PanelSession } from '@website-assistant/api';
import type { SiteState } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { sampleSettings } from '@website-assistant/core/testing';
import { renderToString } from 'react-dom/server';
import { router } from '../src/routes.ts';

/** What the server answered to a request, or an error. */
type Answer = [QueryKey, unknown];

const SESSION: PanelSession = {
  person: { id: 'ana', name: 'Ana', role: 'owner', access: 1 },
  rights: ['read', 'knowledge', 'conversations', 'exports'],
  company: null,
};
const SHOP: SiteState = {
  id: 'shop',
  version: 1,
  latest: 1,
  before: null,
  decided: 1,
  shown: 1,
  settings: sampleSettings(),
};

export const GONE = Object.assign(new Error('not found'), {
  statusCode: 404,
  detail: { data: { error: 'not found' } },
});

/** What somebody reads on the page, the buttons of it that they can press, and how it is written for the browser. */
export async function drawn(
  address: string,
  ...answers: Answer[]
): Promise<{ text: string; buttons: string[]; html: string }> {
  router.update({ history: createMemoryHistory({ initialEntries: [address] }) });
  await router.load();
  // What did not come is not asked for again, so the page says so.
  const queries = { retry: false, retryOnMount: false };
  const client = new QueryClient({ defaultOptions: { queries } });
  const known: Answer[] = [[['session'], SESSION], [['sites'], [SHOP]], ...answers];
  await Promise.allSettled(
    known.map(async ([queryKey, answer]) =>
      client.query({
        queryKey,
        queryFn: () => {
          if (answer instanceof Error) {
            throw answer;
          }
          return answer;
        },
      }),
    ),
  );
  const html = renderToString(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  // When a page breaks, it is not there at all.
  const [page] = must(/<main.*<\/main>/su.exec(html));
  const buttons = page.matchAll(/<button[^>]*aria-disabled="false"[^>]*>(?<name>[^<]+)</gu);
  return {
    text: textIn(page),
    buttons: [...buttons].map(({ groups }) => groups?.['name'] ?? ''),
    html: page,
  };
}

const ENDS_LINE = /^\/(?:h\d|p|header|output|article|td|th|li)$/u;

/** Two words with nothing but an element between them are read out as one. */
function textIn(html: string): string {
  return Array.from(
    html.matchAll(/<(?<tag>[^\s<>]+)(?:\s[^<>]*)?>(?<text>[^<]*)/gu),
    ({ groups: { tag = '', text = '' } = {} }) => (ENDS_LINE.test(tag) ? `\n${text}` : text),
  )
    .join('')
    .replaceAll(/\n+/gu, '\n');
}
