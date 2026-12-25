import { must } from '@website-assistant/core/must';
import { sampleSettings } from '@website-assistant/core/testing';
import { SITE } from '@website-assistant/core/testing/shop/shop';
import { describe, expect, it } from 'vitest';
import { openPanel } from './panel.ts';

describe('the requests about sites', () => {
  it('make a site, change its settings and switch it off', async () => {
    const { client } = await openPanel();
    const made = await client.sites.$post({ json: { id: 'new', settings: sampleSettings() } });
    expect(made.status).toBe(204);
    const site = client.sites[':site'];
    const param = { site: 'new' };
    const change = { param, json: { expected: 0, settings: sampleSettings({ name: 'Nou' }) } };
    expect((await site.settings.$put(change)).status).toBe(204);
    const late = await site.settings.$put(change);
    expect(late.status).toBe(409);
    expect(await late.json()).toStrictEqual({ error: 'changed' });
    const [before] = await (await client.sites.$get()).json();
    expect(before).toMatchObject({ id: 'new', version: 2 });
    const { decided } = must(before);
    const off = await site.version.$put({ param, json: { expected: decided, version: null } });
    expect(off.status).toBe(204);
    const sites = await client.sites.$get();
    expect(await sites.json()).toMatchObject([{ id: 'new', version: null }, { id: SITE }]);
    const usage = await site.usage.$get({ param, query: {} });
    const { month, thisMonth } = await usage.json();
    expect(month).toBe(thisMonth);
    const earlier = await site.usage.$get({ param, query: { month: '2025-12' } });
    expect(await earlier.json()).toMatchObject({ month: '2025-12', thisMonth });
    expect((await site.usage.$get({ param, query: { month: '2025-13' } })).status).toBe(400);
  });

  it('delete a site, as whoever asks has seen it', async () => {
    const { client } = await openPanel();
    const site = client.sites[':site'];
    const late = await site.$delete({ param: { site: SITE }, query: { expected: '7' } });
    expect(late.status).toBe(409);
    expect(await late.json()).toStrictEqual({ error: 'changed' });
    const gone = await site.$delete({ param: { site: SITE }, query: { expected: '0' } });
    expect(gone.status).toBe(204);
    expect(await (await client.sites.$get()).json()).toStrictEqual([]);
  });
});
