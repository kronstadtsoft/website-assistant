import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { SiteState } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { sampleSettings } from '@website-assistant/core/testing';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { words } from '../src/messages/messages.ts';
import { type Talk, TalkContext } from '../src/parts/talk.ts';
import { type SettingsTyping, useSettingsForm } from '../src/settings/use-settings-form.ts';
import { loadSites, SITES } from '../src/sites/sites-data.ts';

const SITE: SiteState = {
  id: 'shop',
  version: 1,
  latest: 1,
  before: null,
  decided: 1,
  shown: 1,
  settings: sampleSettings(),
};

/** The form of the settings, as the page has it when it is drawn. */
async function formWith(talk: Talk, client: QueryClient): Promise<SettingsTyping> {
  const forms: SettingsTyping[] = [];
  function Page(): null {
    forms.push(useSettingsForm(SITE));
    return null;
  }
  const router = createRouter({
    routeTree: createRootRoute({ component: Page }),
    history: createMemoryHistory(),
  });
  await router.load();
  renderToString(
    <QueryClientProvider client={client}>
      <TalkContext value={talk}>
        <RouterProvider router={router} />
      </TalkContext>
    </QueryClientProvider>,
  );
  return must(forms[0]);
}

/** The page of the settings shows the site. `save` saves them, and gives back what the page has said. */
async function open(): Promise<{
  save: () => Promise<Record<keyof Talk, ReturnType<typeof vi.fn>>>;
  leave: () => void;
}> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await loadSites(client);
  // The page shows them, so they are loaded again after a change.
  const page = new QueryObserver(client, { queryKey: SITES, staleTime: Infinity });
  const leave = page.subscribe(vi.fn<() => void>());
  const talk = {
    say: vi.fn<Talk['say']>(),
    failed: vi.fn<Talk['failed']>(),
    ask: vi.fn<Talk['ask']>(),
  };
  const form = await formWith(talk, client);
  return {
    leave,
    async save() {
      form.save();
      const [saving] = client.getMutationCache().getAll();
      await vi.waitFor(() => {
        expect(must(saving).state.status).not.toBe('pending');
      });
      return talk;
    },
  };
}

describe('settings that were saved', () => {
  it('are not said to be lost when only the page could not be loaded again', async () => {
    const sent = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json([SITE]))
      .mockResolvedValueOnce(Response.json([SITE]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', sent);
    const { save, leave } = await open();
    const talk = await save();
    expect(talk.say).toHaveBeenCalledWith(words.settings.savedLive);
    expect(talk.failed).not.toHaveBeenCalled();
    expect(sent.mock.calls.map(([, init]) => init?.method)).toStrictEqual([
      'GET',
      'GET',
      'PUT',
      'GET',
    ]);
    leave();
  });

  it.each([
    ['a file of the look', [SITE], { 'not found': words.look.filesGone }],
    ['the site', [], {}],
  ])('say what is gone: %s', async (_what, sites, own) => {
    const gone = Response.json({ error: 'not found' }, { status: 404 });
    const sent = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json([SITE]))
      .mockResolvedValueOnce(Response.json(sites))
      .mockResolvedValueOnce(gone);
    vi.stubGlobal('fetch', sent);
    const { save, leave } = await open();
    const talk = await save();
    expect(talk.failed).toHaveBeenCalledWith(expect.anything(), words.settings.notSaved, own);
    leave();
  });
});
