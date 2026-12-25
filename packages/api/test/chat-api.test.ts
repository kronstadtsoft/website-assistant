import type { Chat } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { SITE } from '@website-assistant/core/testing/shop/shop';
import { HOURS, WHEN } from '@website-assistant/core/testing/shop/visitor';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ChatPage, openPage } from './chat-page.ts';

const TURN = '/turns/0f8fad5b-d9cb-469f-a165-70867728950e';
const Opened = z.object({ token: z.string(), locale: z.string() });
const ASKING = { body: { question: WHEN } };

describe('a conversation', () => {
  it('is opened, asked, read again, rated and deleted', async () => {
    const page = await openPage();
    const opened = await page.send('POST', '/conversations', {
      body: { locale: 'ro' },
      token: null,
    });
    expect(opened.status).toBe(201);
    const { token, locale } = Opened.parse(await opened.json());
    expect(locale).toBe('ro');

    const asked = await page.send('PUT', TURN, { ...ASKING, token });
    const turn: unknown = await asked.json();
    expect(turn).toMatchObject({
      outcome: 'answered',
      text: HOURS,
      sources: [{ title: 'Program' }],
    });
    const history = await page.send('GET', '/conversation', { token });
    expect(await history.json()).toStrictEqual({ locale: 'ro', turns: [turn] });

    const rated = await page.send('PUT', `${TURN}/helpful`, { body: { helpful: true }, token });
    expect(rated.status).toBe(204);
    expect(await page.visitor.turns()).toMatchObject([{ helpful: true }]);

    const deleted = await page.send('DELETE', '/conversation', { token });
    expect(deleted.status).toBe(204);
    const gone = await page.send('GET', '/conversation', { token });
    expect(gone.status).toBe(410);
    const other = await page.send('GET', '/conversation');
    expect(other.status).toBe(200);
  });

  it('gets its answer also when the visitor has left', async () => {
    const { visitor } = await openPage();
    const { promise: thinking, resolve: stopThinking } = Promise.withResolvers<null>();
    const ask: Chat['ask'] = async (...question) => {
      await thinking;
      return visitor.chat.ask(...question);
    };
    const page = new ChatPage(visitor, { ...visitor.chat, ask });
    void page.send('PUT', TURN, ASKING);
    await vi.waitFor(() => {
      expect(page.after).toHaveLength(1);
    });
    expect(await visitor.turns()).toStrictEqual([]);
    stopThinking(null);
    await Promise.all(page.after);
    expect(await visitor.turns()).toMatchObject([{ outcome: 'answered' }]);
  });

  it('that fails is told to the visitor and noted once, and not as work that failed', async () => {
    const { visitor } = await openPage();
    const error = new Error('secret address');
    const ask = async (): Promise<never> => {
      throw error;
    };
    const page = new ChatPage(visitor, { ...visitor.chat, ask });
    expect((await page.send('PUT', TURN, ASKING)).status).toBe(503);
    expect(page.failures).toStrictEqual([error]);
    await expect(Promise.all(page.after)).resolves.toHaveLength(1);
  });

  it.each([
    ['no token', null],
    ['another token', '0'.repeat(64)],
    ['something else', 'x'],
  ])('is closed to whoever has %s', async (_name, token) => {
    const page = await openPage();
    const answers = await Promise.all([
      page.send('GET', '/conversation', { token }),
      page.send('PUT', TURN, { ...ASKING, token }),
      page.send('PUT', `${TURN}/helpful`, { body: { helpful: true }, token }),
    ]);
    expect(answers.map(({ status }) => status)).toStrictEqual([410, 410, 410]);
    expect(await page.visitor.turns()).toStrictEqual([]);
  });

  it.each(['https://shop.example', 'https://chat.example:444', 'null', ''])(
    'cannot be written to from a page at %s',
    async (from) => {
      const page = await openPage();
      const headers = { Origin: from };
      const answers = await Promise.all([
        page.send('POST', '/conversations', { body: {}, headers }),
        page.send('PUT', TURN, { ...ASKING, headers }),
        page.send('DELETE', '/conversation', { headers }),
      ]);
      expect(answers.map(({ status }) => status)).toStrictEqual([403, 403, 403]);
    },
  );
});

describe('a question', () => {
  it.each([
    ['nothing is asked', TURN, { question: '   ' }, 400],
    ['it is too long', TURN, { question: 'x'.repeat(1001) }, 400],
    ['the request is too large', TURN, { question: 'x'.repeat(20_000) }, 413],
    ['it is not a text', TURN, { question: 1 }, 400],
    ['the turn has no proper identifier', '/turns/1', { question: WHEN }, 400],
  ])('is refused when %s', async (_name, path, body, status) => {
    const page = await openPage();
    const refused = await page.send('PUT', path, { body });
    expect(refused.status).toBe(status);
  });

  it('is refused when it is not JSON, or when a form sent it', async () => {
    const page = await openPage();
    const url = `https://chat.example/api/${SITE}${TURN}`;
    const headers = {
      Authorization: `Bearer ${page.visitor.token}`,
      Origin: 'https://chat.example',
    };
    const json = { ...headers, 'Content-Type': 'application/json' };
    const answers = await Promise.all([
      page.api.request(url, { method: 'PUT', headers: json, body: '{' }),
      page.api.request(url, { method: 'PUT', headers, body: new URLSearchParams(ASKING.body) }),
    ]);
    expect(answers.map(({ status }) => status)).toStrictEqual([400, 400]);
  });

  it('waits when there are too many', async () => {
    const page = await openPage({ limiter: { allow: async (kind) => kind === 'opening' } });
    const refused = await page.send('PUT', TURN, ASKING);
    expect(refused.status).toBe(429);
    expect(await refused.json()).toStrictEqual({ error: 'too many' });
  });
});

describe('a site', () => {
  it('gives its public settings, and nothing about one that does not exist', async () => {
    const page = await openPage();
    const known = await page.get(`/api/${SITE}`);
    expect(await known.json()).toMatchObject({ name: 'Test' });
    const unknown = await Promise.all([
      page.get('/api/none'),
      page.get('/api/NOT%20A%20SITE'),
      page.get('/c/none'),
      page.get('/embed/none.js'),
    ]);
    expect(unknown.map(({ status }) => status)).toStrictEqual([410, 410, 404, 404]);
    // The visitors of a site must get the assistant as soon as somebody turns it on.
    const kept = unknown.map(({ headers }) => headers.get('cache-control'));
    expect(kept).toStrictEqual(kept.map(() => 'no-store'));
  });

  it('has a script that carries its settings and cannot be broken by them', async () => {
    const page = await openPage();
    const { sites } = page.visitor.shop.staff;
    const [site] = await sites.list();
    await sites.save(SITE, 0, { ...must(site).settings, name: '</script><b>' });
    const script = await page.get(`/embed/${SITE}.js`);
    const code = await script.text();
    expect(code).toContain('"origin":"https://chat.example"');
    expect(code).toContain(String.raw`"name":"\u003c/script>\u003cb>"`);
    expect(code).toContain('start(CONFIG);');
    expect(script.headers.get('cache-control')).toBe('public, max-age=300');
  });

  it('is shown only inside the pages on its list', async () => {
    const page = await openPage();
    const chat = await page.get(`/c/${SITE}`);
    const policy = chat.headers.get('content-security-policy');
    expect(policy).toContain('frame-ancestors https://example.test');
    expect(policy).toContain("default-src 'none'");
    expect(chat.headers.get('cache-control')).toBe('no-store, no-transform');
  });
});

describe('an installation without its built files', () => {
  it('still says that a site does not exist', async () => {
    const page = await openPage();
    page.files.clear();
    const answers = await Promise.all([page.get('/c/none'), page.get('/embed/none.js')]);
    expect(answers.map(({ status }) => status)).toStrictEqual([404, 404]);
  });

  it.each([
    ['/loader.js', `/embed/${SITE}.js`, 404],
    ['/chat.html', `/c/${SITE}`, 404],
    ['/chat.html', `/c/${SITE}`, 500],
  ])('says so when %s cannot be read, and nobody keeps that', async (file, path, status) => {
    const page = await openPage();
    page.files.set(file, new Response('broken', { status }));
    const answer = await page.get(path);
    expect(answer.status).toBe(503);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    expect(page.failures).toHaveLength(1);
  });
});

describe('the health of the chat', () => {
  it('is good when the database answers', async () => {
    const page = await openPage();
    const health = await page.get('/health');
    expect(health.status).toBe(200);
  });

  it('is bad when it does not, without a word about why', async () => {
    const { visitor } = await openPage();
    const error = new Error('secret address');
    const site = async (): Promise<never> => {
      throw error;
    };
    const page = new ChatPage(visitor, { ...visitor.chat, site });
    const health = await page.get('/health');
    expect(health.status).toBe(503);
    expect(await health.json()).toStrictEqual({ error: 'unavailable' });
    expect(page.failures).toStrictEqual([error]);
  });
});
