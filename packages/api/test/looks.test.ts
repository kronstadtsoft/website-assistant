import { Look, PackedLook } from '@website-assistant/core';
import { samplePicture, sampleSettings } from '@website-assistant/core/testing';
import { SITE } from '@website-assistant/core/testing/shop/shop';
import { parseResponse } from 'hono/client';
import { describe, expect, it } from 'vitest';
import { ChatPage } from './chat-page.ts';
import { FROM_US, openPanel, type Panel } from './panel.ts';

const PICTURE = samplePicture();
/** Larger than any other request may be. */
const LARGE = 300_000;
const TOO_LARGE = 1_600_000;

async function add({ client }: Panel, file: BlobPart): Promise<string> {
  const { id } = await parseResponse(
    client.looks.files.$post(undefined, { init: { body: new Blob([file]) } }),
  );
  return id;
}

describe('the requests about looks', () => {
  it('take a picture, show it, and give it with the look to another installation', async () => {
    const [here, there] = [await openPanel(), await openPanel()];
    const logo = await add(here, PICTURE);
    const shown = await here.send(`/looks/files/${logo}`);
    expect(shown.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await shown.arrayBuffer())).toStrictEqual(PICTURE);

    const look = Look.parse({ logo, corners: 3 });
    const packed = await parseResponse(here.client.looks.pack.$post({ json: { look } }));
    const json = PackedLook.parse(packed);
    expect(await parseResponse(there.client.looks.unpack.$post({ json }))).toStrictEqual(look);
    expect((await there.send(`/looks/files/${logo}`)).status).toBe(200);
  });

  it('refuse what is neither a picture nor a font, and what is too large', async () => {
    const { send } = await openPanel();
    const statuses = await Promise.all(
      [new Uint8Array(LARGE), new Uint8Array(TOO_LARGE)].map(async (body) => {
        const { status } = await send('/looks/files', { method: 'POST', headers: FROM_US, body });
        return status;
      }),
    );
    expect(statuses).toStrictEqual([400, 413]);
    // Every other request has the smaller limit still.
    const other = { method: 'POST', headers: FROM_US, body: new Uint8Array(LARGE) };
    expect((await send('/sites', other)).status).toBe(413);
    expect((await send(`/looks/files/${'f'.repeat(64)}`)).status).toBe(404);
  });

  it('take no file from a page that is not ours, or from whoever may not change it', async () => {
    const { send } = await openPanel();
    const from = { ...FROM_US, origin: 'https://elsewhere.example' };
    const init = { method: 'POST', body: PICTURE };
    expect((await send('/looks/files', { ...init, headers: from })).status).toBe(403);
    const { send: sendAsViewer } = await openPanel('viewer');
    expect((await sendAsViewer('/looks/files', { ...init, headers: FROM_US })).status).toBe(403);
  });
});

describe('the look of a site', () => {
  it('reaches the chat and the script on the website', async () => {
    const panel = await openPanel();
    const logo = await add(panel, PICTURE);
    const button = { shape: 'round', icon: 'spark', picture: logo };
    const look = Look.parse({ logo, button, css: '.title { color: red }' });
    const settings = sampleSettings({ look });
    const json = { expected: 0, settings };
    await panel.client.sites[':site'].settings.$put({ param: { site: SITE }, json });
    const page = new ChatPage(panel.guest);

    const styles = await page.get(`/c/${SITE}?look`);
    expect(styles.headers.get('content-type')).toBe('text/css; charset=utf-8');
    expect(styles.headers.get('cache-control')).toBe('no-store');
    expect(await styles.text()).toMatch(/\.title \{ color: red \}$/u);

    const script = await page.get(`/embed/${SITE}.js`);
    expect(await script.text()).toContain(`"https://chat.example/files/${logo}"`);

    const file = await page.get(`/files/${logo}`);
    expect(file.headers.get('content-type')).toBe('image/png');
    expect(file.headers.get('cache-control')).toContain('immutable');
    expect(file.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(new Uint8Array(await file.arrayBuffer())).toStrictEqual(PICTURE);
    expect((await page.get('/files/other')).status).toBe(404);
  });
});
