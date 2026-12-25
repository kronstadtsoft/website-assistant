import { describe, expect, it } from 'vitest';
import { PLAIN, websiteOf, websitesOf, XML } from './website.ts';

async function packed(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).bytes();
}

describe('a list of pages', () => {
  const ENTRY = '<url><loc>ORIGIN/a</loc></url>';

  it.each([
    ['breaks off between two pages', `<urlset>${ENTRY}`],
    ['breaks off in a page', `<urlset>${ENTRY}<url><loc>ORIGIN/b`],
    ['breaks off in a comment', `<urlset>${ENTRY}<!-- <url></urlset>`],
    ['has parts that do not belong together', `<urlset>${ENTRY}<url></urlset>`],
    [
      'names a page without its address',
      `<urlset>${ENTRY}<url><priority>1</priority></url></urlset>`,
    ],
    ['has an address that is none', `<urlset>${ENTRY}<url><loc>nothing</loc></url></urlset>`],
    // Every end is compared with all that lies around it, so its parts cannot lie in each other without end.
    ['is as deep as no list', `<urlset>${ENTRY}${'<a>'.repeat(10)}${'</a>'.repeat(10)}</urlset>`],
  ])('is not whole when it %s', async (_, body) => {
    const { origin, listed } = await websiteOf({ '/sitemap.xml': { headers: XML, body } });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: false });
  });

  it.each([
    ['an error in plain words', 'Database error'],
    ['nothing at all', ''],
  ])('is not whole when it is %s', async (_, body) => {
    const { listed } = await websiteOf({ '/sitemap.xml': { headers: PLAIN, body } });
    expect(await listed()).toStrictEqual({ pages: [], isWhole: false });
  });

  it('is not whole when a line of a plain text is no address', async () => {
    const body = 'ORIGIN/a\nand so on\n';
    const { origin, listed } = await websiteOf({ '/sitemap.xml': { headers: PLAIN, body } });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: false });
  });

  it.each([
    ['is not asked for', 'Sitemap: ftp://files.example/list.xml'],
    [
      'stands behind too many others',
      `${'Sitemap: /sitemap.xml\n'.repeat(100)}Sitemap: /others.xml`,
    ],
  ])('is not whole when another one %s', async (_, rules) => {
    const { origin, listed } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: rules },
      '/sitemap.xml': { headers: XML, body: `<urlset>${ENTRY}</urlset>` },
    });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: false });
  });

  it('is whole when the rules name none behind the word', async () => {
    const { origin, listed } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'Sitemap: \nSitemap: # none' },
      '/sitemap.xml': { headers: XML, body: `<urlset>${ENTRY}</urlset>` },
    });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: true });
  });

  it.each([
    ['with spaces in its tags', '<urlset ><url ><loc >ORIGIN/a</loc ></url ></urlset >'],
    ['with a sign in an attribute', `<urlset a="1/2" b='c'>${ENTRY}</urlset>`],
    [
      'with its first lines',
      `<?xml version="1.0"?><?xml-stylesheet href="/a.xsl"?><!DOCTYPE urlset>\n<urlset>${ENTRY}</urlset>\n`,
    ],
    [
      'with all that others add to it',
      `<urlset>${ENTRY.replace('</url>', `${'<a>'.repeat(8)}${'</a>'.repeat(8)}</url>`)}</urlset>`,
    ],
    ['with an empty part', `<urlset><url><lastmod/><loc>ORIGIN/a</loc></url></urlset>`],
  ])('is whole %s', async (_, body) => {
    const { origin, listed } = await websiteOf({ '/sitemap.xml': { headers: XML, body } });
    expect(await listed()).toStrictEqual({ pages: [`${origin}/a`], isWhole: true });
  });

  it('is whole when it is empty', async () => {
    const { listed } = await websiteOf({ '/sitemap.xml': { headers: XML, body: '<urlset/>' } });
    expect(await listed()).toStrictEqual({ pages: [], isWhole: true });
  });

  it('is not whole when the rules name it and it is missing, wherever it is', async () => {
    const { listed } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'Sitemap: /sitemap.xml' },
    });
    expect(await listed()).toStrictEqual({ pages: [], isWhole: false });
  });

  it.each(['application/xml', 'application/gzip', 'application/octet-stream', 'text/html'])(
    'can be packed, also as %s and behind another address',
    async (type) => {
      const { visit } = websitesOf({
        'https://shop.example/sitemap.xml': {
          status: 301,
          headers: { location: '/sitemap.xml.gz' },
        },
        'https://shop.example/sitemap.xml.gz': {
          headers: { 'content-type': type },
          body: await packed('<urlset><url><loc>https://shop.example/a</loc></url></urlset>'),
        },
      });
      expect(await visit.listed('https://shop.example/')).toStrictEqual({
        pages: ['https://shop.example/a'],
        isWhole: true,
      });
    },
  );

  it.each([
    ['cannot be unpacked', async () => (await packed('<urlset/>')).subarray(0, 20)],
    [
      'is too long as soon as it is unpacked',
      async () => packed(`<urlset>${' '.repeat(6e6)}</urlset>`),
    ],
    ['is a picture', async () => Uint8Array.from([137, 80])],
  ])('is not whole when it %s', async (_, bodyOf) => {
    const headers = { 'content-type': 'image/png' };
    const { visit } = websitesOf({
      'https://shop.example/sitemap.xml': { headers, body: await bodyOf() },
    });
    expect(await visit.listed('https://shop.example/')).toStrictEqual({
      pages: [],
      isWhole: false,
    });
  });
});
