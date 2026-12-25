import { describe, expect, it, vi } from 'vitest';
import { createWebReader } from '../src/index.ts';
import { PLAIN, websiteOf, websitesOf, XML } from './website.ts';

const SHOP = 'https://shop.example';

describe('an address on this computer', () => {
  it.each([
    'http://localhost/a',
    'https://localhost:8080/a',
    'https://localhost./a',
    'http://panel.localhost/a',
    'https://intern.test/a',
    'http://127.0.0.1/a',
    'https://127.8.9.1/a',
    'https://[::1]/a',
    'https://[::]/a',
    'https://[::ffff:127.0.0.1]/a',
    'https://[::ffff:0.0.0.0]/a',
  ])('is not asked for the rules of a public website: %s', async (location) => {
    const { visit, asked } = websitesOf({
      [`${SHOP}/robots.txt`]: { status: 302, headers: { location } },
    });
    expect(await visit.read(`${SHOP}/a`, false)).toStrictEqual({ state: 'failed' });
    expect(asked).toStrictEqual([`${SHOP}/robots.txt`]);
  });

  it('is not asked for a list of a public website', async () => {
    const { visit, asked } = websitesOf({
      [`${SHOP}/robots.txt`]: { headers: PLAIN, body: 'Sitemap: http://localhost/list.xml' },
    });
    expect(await visit.listed(`${SHOP}/`)).toStrictEqual({ pages: [], isWhole: false });
    expect(asked).toStrictEqual([`${SHOP}/robots.txt`]);
  });

  it('is not asked when a list of a public website moved there', async () => {
    const { visit, asked } = websitesOf({
      [`${SHOP}/sitemap.xml`]: { status: 301, headers: { location: 'https://localhost/1.xml' } },
    });
    expect(await visit.listed(`${SHOP}/`)).toStrictEqual({ pages: [], isWhole: false });
    expect(asked).toStrictEqual([`${SHOP}/robots.txt`, `${SHOP}/sitemap.xml`]);
  });

  it('is asked when the website itself is there', async () => {
    const { visit } = websitesOf({
      'http://localhost:4000/sitemap.xml': {
        headers: XML,
        body: '<urlset><url><loc>http://localhost:4000/a</loc></url></urlset>',
      },
      'http://localhost:4000/a': '<p>Text.</p>',
    });
    expect(await visit.listed('http://localhost:4000/')).toStrictEqual({
      pages: ['http://localhost:4000/a'],
      isWhole: true,
    });
    expect(await visit.read('http://localhost:4000/a', false)).toMatchObject({ state: 'read' });
  });
});

describe('looking for the pages of a website', () => {
  it('has one end for all its requests, and keeps what was found so far', async () => {
    const ends = new Map<number, AbortController>();
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((time) => {
      const end = new AbortController();
      ends.set(time, end);
      return end.signal;
    });
    const website = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response('Sitemap: /1.xml\nSitemap: /2.xml\nSitemap: /3.xml', { headers: PLAIN }),
      )
      .mockResolvedValueOnce(
        new Response(`<urlset><url><loc>${SHOP}/a</loc></url></urlset>`, { headers: XML }),
      )
      .mockImplementationOnce(async () => {
        ends.get(60_000)?.abort();
        return new Response(`<urlset><url><loc>${SHOP}/late</loc></url></urlset>`, {
          headers: XML,
        });
      });
    const listed = await createWebReader(website).visit().listed(`${SHOP}/`);
    expect(listed).toStrictEqual({ pages: [`${SHOP}/a`], isWhole: false });
    expect(website.mock.calls.map(([url]) => url)).toStrictEqual([
      `${SHOP}/robots.txt`,
      `${SHOP}/1.xml`,
      `${SHOP}/2.xml`,
    ]);
  });

  it('is only so many requests, also when every list is on another website', async () => {
    const lists = Array.from({ length: 8 }, (_, index) => `https://${index}.example/list.xml`);
    const { visit, asked } = websitesOf({
      [`${SHOP}/robots.txt`]: {
        headers: PLAIN,
        body: lists.map((list) => `Sitemap: ${list}`).join('\n'),
      },
    });
    expect(await visit.listed(`${SHOP}/`)).toStrictEqual({ pages: [], isWhole: false });
    expect(asked).toHaveLength(9);
  });

  it('forbids no page of a website whose rules it had no more time for', async () => {
    const lists = Array.from({ length: 8 }, (_, index) => `https://${index}.example/list.xml`);
    const { visit } = websitesOf({
      [`${SHOP}/robots.txt`]: {
        headers: PLAIN,
        body: lists.map((list) => `Sitemap: ${list}`).join('\n'),
      },
      'https://7.example/a': '<p>Text.</p>',
    });
    await visit.listed(`${SHOP}/`);
    expect(await visit.read('https://7.example/a', false)).toMatchObject({ state: 'read' });
  });
});

describe('what is known already', () => {
  it('is not asked for again, and needs no time', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const { visit, asked } = websitesOf({ [`${SHOP}/a`]: '<p>Text.</p>' });
    await visit.read(`${SHOP}/a`, false);
    timeout.mockClear();
    await visit.allows(`${SHOP}/a`);
    await visit.allows(`${SHOP}/b`);
    expect(timeout).not.toHaveBeenCalled();
    expect(asked).toStrictEqual([`${SHOP}/robots.txt`, `${SHOP}/a`]);
  });

  it('stays known when somebody else has no more time', async () => {
    const lists = ['bad', '1', '2', '3', '4', 'bad'].map((name) => `https://${name}.example/`);
    const { visit, asked } = websitesOf({
      [`${SHOP}/robots.txt`]: {
        headers: PLAIN,
        body: lists.map((list, index) => `Sitemap: ${list}${index}.xml`).join('\n'),
      },
      'https://bad.example/robots.txt': { status: 500 },
    });
    await visit.listed(`${SHOP}/`);
    expect(asked).toHaveLength(9);
    await visit.read('https://bad.example/a', false);
    expect(asked.filter((url) => url.includes('bad'))).toHaveLength(1);
  });
});

describe('a page that was closed', () => {
  it.each([401, 407, 451])('on purpose loses its text at once: %i', async (status) => {
    const { visit } = websitesOf({ [`${SHOP}/a`]: { status } });
    expect(await visit.read(`${SHOP}/a`, false)).toStrictEqual({
      state: 'not allowed',
      links: [],
    });
  });

  it('perhaps only to machines, and only for a while, keeps it', async () => {
    const { read } = await websiteOf({ '/page': { status: 403 } });
    expect(await read('/page')).toStrictEqual({ state: 'refused' });
  });

  it('does not close the others when it is the file with the rules', async () => {
    const { read } = await websiteOf({ '/robots.txt': { status: 401 }, '/a': '<p>Text.</p>' });
    expect(await read('/a')).toMatchObject({ state: 'read' });
  });
});
