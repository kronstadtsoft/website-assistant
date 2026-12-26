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

function browserWith(html: string, url = URL): ReturnType<typeof vi.fn<OpenPage>> {
  return vi.fn<OpenPage>().mockResolvedValue({ state: 'open', url, html });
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

  it('stays as it was when the browser shows less, or cannot open it', async () => {
    const less = websitesOf({ [URL]: FEW }, browserWith(EMPTY));
    const unable = websitesOf({ [URL]: FEW }, async () => ({ state: 'unable' }));
    const read = { state: 'read', body: 'Comandă online.' };
    expect(await less.visit.read(URL, false)).toMatchObject(read);
    expect(await unable.visit.read(URL, false)).toMatchObject(read);
  });

  it('fails when the browser has no time now, so that nobody loses its last text', async () => {
    const { visit } = websitesOf({ [URL]: FEW }, async () => ({ state: 'busy' }));
    expect(await visit.read(URL, false)).toStrictEqual({ state: 'failed' });
  });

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
