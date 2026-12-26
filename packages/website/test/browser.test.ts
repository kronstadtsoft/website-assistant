// Many websites write their text only in the browser. Without one, such a page is almost empty.
import { describe, expect, it, vi } from 'vitest';
import type { OpenPage } from '../src/index.ts';
import { websitesOf } from './website.ts';

const URL = 'https://example.com/meniu';
const EMPTY = '<div id="root"></div><script src="/app.js"></script>';
const FEW = '<p>Comandă online.</p><div id="root"></div>';
const FULL = `<p>${'Deschis zilnic. '.repeat(40)}</p>`;
const SHOWN = '<h1>Meniu</h1><p>Pizza cu ciuperci, 28 lei.</p><a href="/desert">Desert</a>';
const READ = {
  state: 'read',
  title: 'Meniu',
  body: 'Pizza cu ciuperci, 28 lei.\n\nDesert',
  sameAs: null,
  links: ['https://example.com/desert'],
};

function browserWith(html: string, url: string | null = URL): ReturnType<typeof vi.fn<OpenPage>> {
  return vi.fn<OpenPage>().mockResolvedValue({ url, html });
}

describe('a page that is almost empty', () => {
  it.each([
    ['nothing', EMPTY],
    ['a few words', FEW],
  ])('is opened in the browser when it has %s', async (_, body) => {
    const openPage = browserWith(SHOWN);
    const { visit } = websitesOf({ [URL]: body }, openPage);
    expect(await visit.read(URL, false)).toStrictEqual(READ);
    expect(openPage.mock.calls).toStrictEqual([[URL]]);
  });

  it('has only what is there without a browser when that cannot open it', async () => {
    const openPage = vi.fn<OpenPage>().mockRejectedValue(new Error('no time'));
    const { visit } = websitesOf({ [URL]: `${FEW}<a href="/a">A</a>` }, openPage);
    expect(await visit.read(URL, false)).toMatchObject({
      state: 'read',
      body: 'Comandă online.\n\nA',
      links: ['https://example.com/a'],
      isPartial: true,
    });
  });

  it('keeps the longer text, and the links of both', async () => {
    const plain = '<p>Sunați-ne oricând doriți.</p><a href="/a">A</a>';
    const shown = '<nav><a href="/b">B</a><a href="/c">C</a></nav><p>Bun venit!</p>';
    const { visit } = websitesOf({ [URL]: plain }, browserWith(shown));
    expect(await visit.read(URL, false)).toMatchObject({
      body: 'Sunați-ne oricând doriți.\n\nA',
      links: ['https://example.com/a', 'https://example.com/b', 'https://example.com/c'],
      isPartial: true,
    });
  });

  it.each([
    ['a short text that was ready', '<p>Meniul zilei.</p>', URL, false],
    ['a short text that was not ready', '<p>Se încarcă…</p>', null, true],
    ['a long text that was not ready', FULL, null, true],
    ['a long text that was ready', FULL, URL, false],
    ['more parts than anybody can read', '<b>a</b>'.repeat(40_000), URL, true],
    ['nothing', '<div id="root"></div>', URL, true],
  ])(
    'says whether there can be more, when the browser shows %s',
    async (_, html, url, isPartial) => {
      const { visit } = websitesOf({ [URL]: EMPTY }, browserWith(html, url));
      const page = await visit.read(URL, false);
      expect('isPartial' in page).toBe(isPartial);
    },
  );

  it.each(['id=1', 'pagina=99', ''])(
    'is another one when it led from "?id=99" to "?%s"',
    async (query) => {
      const to = `${URL}?${query}`;
      const { visit } = websitesOf({ [`${URL}?id=99`]: EMPTY }, browserWith(SHOWN, to));
      expect(await visit.read(`${URL}?id=99`, false)).toStrictEqual({ state: 'moved', to });
    },
  );

  it.each([`${URL}/`, `${URL}?lang=ro`, `${URL}#sus`])(
    'is the same one when its script only changed its address to %s',
    async (url) => {
      const { visit } = websitesOf({ [URL]: EMPTY }, browserWith(SHOWN, url));
      expect(await visit.read(URL, false)).toStrictEqual(READ);
    },
  );

  it('is another one when the browser was led away', async () => {
    const other = 'https://example.com/acasa';
    const { visit } = websitesOf({ [URL]: EMPTY }, browserWith(SHOWN, other));
    expect(await visit.read(URL, false)).toStrictEqual({ state: 'moved', to: other });
  });

  it('is not read when it asks for that only in the browser', async () => {
    const page = `<meta name="robots" content="noindex">${SHOWN}`;
    const { visit } = websitesOf({ [URL]: EMPTY }, browserWith(page));
    expect(await visit.read(URL, false)).toMatchObject({ state: 'not allowed' });
  });

  it('asks machines the same as before', async () => {
    const headers = { 'content-type': 'text/html', 'x-robots-tag': 'nofollow' };
    const { visit } = websitesOf({ [URL]: { headers, body: EMPTY } }, browserWith(SHOWN));
    expect(await visit.read(URL, false)).toStrictEqual({ ...READ, links: [] });
  });
});

describe('the browser', () => {
  const RULES = 'User-agent: *\nDisallow: /meniu';

  it.each([
    ['has its text', URL, { [URL]: FULL }],
    ['asks not to be read', URL, { [URL]: `<meta name="robots" content="noindex">${EMPTY}` }],
    ['is forbidden', URL, { 'https://example.com/robots.txt': RULES, [URL]: EMPTY }],
    ['is missing', URL, {}],
    ['is on this computer', 'http://localhost/a', { 'http://localhost/a': EMPTY }],
  ])('does not open a page that %s', async (_, url, answers) => {
    const openPage = browserWith(SHOWN);
    await websitesOf(answers, openPage).visit.read(url, false);
    expect(openPage).not.toHaveBeenCalled();
  });
});
