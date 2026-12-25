import { describe, expect, it, vi } from 'vitest';
import { createWebReader } from '../src/index.ts';
import { PLAIN, websiteOf, websitesOf, XML } from './website.ts';

describe('the pages that a website lists', () => {
  const indexOf = (...lists: string[]): string =>
    `<sitemapindex>${lists.map((path) => `<sitemap><loc>ORIGIN${path}</loc></sitemap>`).join('')}</sitemapindex>`;
  const list = (...paths: string[]): string =>
    `<urlset>${paths.map((path) => `<url><loc>ORIGIN${path}</loc></url>`).join('')}</urlset>`;

  it('are none when it has no list', async () => {
    const { listed } = await websiteOf({});
    expect(await listed()).toStrictEqual({ pages: [], isWhole: true });
  });

  it('can be in several lists, at the address that its rules name', async () => {
    const { origin, listed } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'Sitemap: /index.xml' },
      '/index.xml': { headers: XML, body: indexOf('/1.xml', '/2.xml') },
      '/1.xml': { headers: XML, body: list('/a', '/b?x=1&amp;y=2') },
      '/2.xml': { headers: XML, body: list('/a', '/c?f[]=1') },
    });
    expect(await listed()).toStrictEqual({
      pages: [`${origin}/a`, `${origin}/b?x=1&y=2`, `${origin}/c?f[]=1`],
      isWhole: true,
    });
  });

  it('can be written in several ways', async () => {
    const body =
      '<x:urlset><x:url><x:loc>\n ORIGIN/a </x:loc></x:url><x:url><x:loc><![CDATA[ORIGIN/b?x=1&y=2]]></x:loc></x:url>' +
      '<x:url><x:loc>ORIGIN/c?x=1&#38;y=2&#x26;z=&apos;</x:loc></x:url></x:urlset>';
    const { origin, listed } = await websiteOf({ '/sitemap.xml': { headers: XML, body } });
    expect(await listed()).toStrictEqual({
      pages: [`${origin}/a`, `${origin}/b?x=1&y=2`, `${origin}/c?x=1&y=2&z=%27`],
      isWhole: true,
    });
  });

  it('can be the lines of a plain text', async () => {
    const body = 'ORIGIN/a\r\n\nORIGIN/b\n';
    const { origin, listed } = await websiteOf({ '/sitemap.xml': { headers: PLAIN, body } });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`, `${origin}/b`], isWhole: true });
  });

  it('are no pictures, and nothing that is only a comment', async () => {
    const body =
      '<urlset><url><loc>ORIGIN/a</loc><image:image><image:loc>ORIGIN/a.jpg</image:loc></image:image></url>' +
      '<!-- <url><loc>ORIGIN/old</loc></url> --></urlset>';
    const { origin, listed } = await websiteOf({ '/sitemap.xml': { headers: XML, body } });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: true });
  });

  it('are not all known when there are too many', async () => {
    const paths = Array.from({ length: 10_001 }, (_, index) => `/${index}`);
    const { listed } = await websiteOf({ '/sitemap.xml': { headers: XML, body: list(...paths) } });
    const { pages, isWhole } = await listed();
    expect([pages.length, isWhole]).toStrictEqual([10_000, false]);
  });

  it.each([
    ['leads to itself', { status: 301, headers: { location: '/sitemap.xml' } }],
    ['turns us away', { status: 403 }],
    ['is a list of something else', { headers: XML, body: '<rss><link>ORIGIN/a</link></rss>' }],
  ])('are not all known when the list %s', async (_, answer) => {
    const { listed } = await websiteOf({ '/sitemap.xml': answer });
    expect(await listed()).toStrictEqual({ pages: [], isWhole: false });
  });

  it('are none when a page stands where the list usually is, but not where the website names one', async () => {
    const usual = await websiteOf({ '/sitemap.xml': '<p>Nimic aici.</p>' });
    expect(await usual.listed()).toStrictEqual({ pages: [], isWhole: true });
    const named = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'Sitemap: /list.xml' },
      '/list.xml': '<p>Nimic aici.</p>',
    });
    expect(await named.listed()).toStrictEqual({ pages: [], isWhole: false });
    const missing = await websiteOf({
      '/sitemap.xml': { headers: XML, body: indexOf('/1.xml') },
    });
    expect(await missing.listed()).toStrictEqual({ pages: [], isWhole: false });
  });

  it('are not looked for where the rules forbid it', async () => {
    const { asked, listed, origin } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'User-agent: *\nDisallow: /private' },
      '/sitemap.xml': { headers: XML, body: indexOf('/private/1.xml', '/2.xml', '/3.xml') },
      '/2.xml': { status: 301, headers: { location: '/private/2.xml' } },
      '/3.xml': { headers: XML, body: list('/a') },
    });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: false });
    expect(asked).toStrictEqual(['/robots.txt', '/sitemap.xml', '/2.xml', '/3.xml']);
  });

  it('are asked for only with "https", except on this computer', async () => {
    const website = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response('Sitemap: http://example.com/list.xml', { headers: PLAIN }),
      )
      .mockResolvedValueOnce(new Response('<urlset></urlset>', { headers: XML }));
    const visit = createWebReader(website).visit();
    expect(await visit.listed('https://example.com/')).toStrictEqual({ pages: [], isWhole: true });
    expect(website.mock.calls.map(([url]) => url)).toStrictEqual([
      'https://example.com/robots.txt',
      'https://example.com/list.xml',
    ]);
  });

  it('are found where the list moved to', async () => {
    const { origin, listed } = await websiteOf({
      '/sitemap.xml': { status: 301, headers: { location: '/wp-sitemap.xml' } },
      '/wp-sitemap.xml': { headers: XML, body: list('/a') },
    });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: true });
  });

  it('are not all known while one of the lists cannot be read', async () => {
    const { origin, listed } = await websiteOf({
      '/sitemap.xml': { headers: XML, body: indexOf('/1.xml', '/2.xml') },
      '/1.xml': { status: 500 },
      '/2.xml': { headers: XML, body: list('/a') },
    });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: false });
  });

  it('are read from so many lists, each only once', async () => {
    const lists = Array.from({ length: 10 }, (_, index) => `/${index}.xml`);
    const { asked, listed } = await websiteOf({
      '/sitemap.xml': { headers: XML, body: indexOf('/sitemap.xml', ...lists) },
    });
    expect(await listed()).toStrictEqual({ pages: [], isWhole: false });
    expect(asked).toStrictEqual(['/robots.txt', '/sitemap.xml', ...lists.slice(0, 7)]);
  });

  it('are not all known when the list leads to lists of another website', async () => {
    const { visit, asked } = websitesOf({
      'https://www.shop.example/robots.txt': { status: 404 },
      'https://www.shop.example/sitemap.xml': {
        headers: XML,
        body: `<sitemapindex><sitemap><loc>https://other.example/1.xml</loc></sitemap>
          <sitemap><loc>https://shop.example/2.xml</loc></sitemap></sitemapindex>`,
      },
      'https://shop.example/2.xml': { headers: PLAIN, body: 'https://shop.example/a' },
    });
    expect(await visit.listed('https://www.shop.example/')).toStrictEqual({
      pages: ['https://shop.example/a'],
      isWhole: false,
    });
    expect(asked.filter((url) => url.includes('other'))).toStrictEqual([]);
  });

  it('can be anywhere when the rules of the website say so', async () => {
    const { visit } = websitesOf({
      'https://shop.example/robots.txt': {
        headers: PLAIN,
        body: 'Sitemap: https://files.example/index.xml?utm_source=x',
      },
      'https://files.example/index.xml?utm_source=x': {
        headers: XML,
        body: `<sitemapindex><sitemap><loc>https://files.example/1.xml</loc></sitemap>
          <sitemap><loc>https://shop.example/2.xml</loc></sitemap></sitemapindex>`,
      },
      'https://files.example/1.xml': { headers: PLAIN, body: 'https://shop.example/a' },
      'https://shop.example/2.xml': { headers: PLAIN, body: 'https://shop.example/b' },
    });
    expect(await visit.listed('https://shop.example/')).toStrictEqual({
      pages: ['https://shop.example/a', 'https://shop.example/b'],
      isWhole: true,
    });
  });
});
