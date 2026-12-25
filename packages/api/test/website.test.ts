import { SITE } from '@website-assistant/core/testing/shop/shop';
import { describe, expect, it } from 'vitest';
import { openPanel } from './panel.ts';

const SETTINGS = {
  address: 'https://shop.example.com/',
  leaveOut: ['/blog/*'],
  rhythm: 'week',
} as const;
const settings = { ...SETTINGS, leaveOut: [...SETTINGS.leaveOut] };
const param = { site: SITE };

describe('the website of a site', () => {
  it('is set, read again and given up', async () => {
    const { client } = await openPanel();
    const { website } = client.sites[':site'];
    const none = await website.$get({ param });
    expect(await none.json()).toMatchObject({ settings: null, saved: 0 });
    const set = await website.$put({ param, json: { expected: 0, settings } });
    expect(set.status).toBe(204);
    const state = await website.$get({ param });
    expect(await state.json()).toMatchObject({ settings, saved: 1, isUsed: false });
    expect((await website.readings.$post({ param, json: { expected: 1 } })).status).toBe(204);
    expect((await website.readings.$post({ param, json: { expected: 0 } })).status).toBe(409);
    const pages = await website.pages.$get({ param });
    expect(await pages.json()).toStrictEqual([]);
    const late = await website.$put({ param, json: { expected: 0, settings: null } });
    expect(late.status).toBe(409);
    await website.$put({ param, json: { expected: 1, settings: null } });
    const after = await website.$get({ param });
    expect(await after.json()).toMatchObject({ settings: null, saved: 2 });
    expect((await website.readings.$post({ param, json: { expected: 2 } })).status).toBe(404);
  });

  it('must have an address that everybody can open', async () => {
    const { client } = await openPanel();
    const { website } = client.sites[':site'];
    const wrong = { ...settings, address: 'ftp://example.com' };
    const refused = await website.$put({ param, json: { expected: 0, settings: wrong } });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: 'not valid' });
  });

  it('can be seen by whoever may only read, and a page that is not there cannot', async () => {
    const { client } = await openPanel('viewer');
    const { website } = client.sites[':site'];
    expect((await website.$get({ param })).status).toBe(200);
    expect((await website.$put({ param, json: { expected: 0, settings } })).status).toBe(403);
    expect((await client.pages[':page'].$get({ param: { page: 'nothing' } })).status).toBe(404);
  });
});
