import { describe, expect, it, vi } from 'vitest';
import { createWebReader } from '../src/index.ts';
import { websiteOf } from './website.ts';

describe('a page that has no text for us', () => {
  it.each([
    ['is in the way of too many others', { status: 429 }, 'failed'],
    ['comes only in part', { status: 206, body: '<p>Preț</p>' }, 'failed'],
    [
      'is plain text',
      { headers: { 'content-type': 'text/plain; name=a.html' }, body: 'a' },
      'not a page',
    ],
    ['is missing', { status: 404 }, 'missing'],
    ['is gone', { status: 410 }, 'missing'],
    ['turns us away', { status: 403 }, 'refused'],
    ['is broken', { status: 500 }, 'failed'],
    ['is a PDF', { headers: { 'content-type': 'application/pdf' }, body: '%PDF' }, 'not a page'],
    ['is far too large', { body: `<p>${'x'.repeat(4_000_000)}</p>` }, 'too large'],
    ['has far too many parts', { body: '<b>a</b>'.repeat(40_000) }, 'too large'],
    ['is not there now', { status: 503, headers: { location: '/b' } }, 'failed'],
    ['is only for some, who are led away', { status: 403, headers: { location: '/b' } }, 'refused'],
  ])('because it %s', async (_, answer, state) => {
    const { read } = await websiteOf({ '/page': answer });
    expect(await read('/page')).toStrictEqual({ state });
  });

  it('because it needs its scripts, and still leads to others', async () => {
    const page = '<div id="root"></div><script>start()</script><a href="/a"></a>';
    const { origin, read } = await websiteOf({ '/page': page });
    expect(await read('/page')).toStrictEqual({ state: 'no text', links: [`${origin}/a`] });
  });

  it('because it never ends, and it is told to stop', async () => {
    const endless = new ReadableStream({
      pull(stream) {
        stream.enqueue(new Uint8Array(1_000_000));
      },
    });
    const headers = { 'content-type': 'text/html' };
    const website = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(new Response(endless, { headers }));
    const visit = createWebReader(website).visit();
    expect(await visit.read('https://example.com/a', false)).toStrictEqual({ state: 'too large' });
    expect(website.mock.lastCall?.[1]?.signal?.aborted).toBe(true);
  });

  it('because nothing answers', async () => {
    const offline = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockRejectedValue(new TypeError('offline'));
    const visit = createWebReader(offline).visit();
    expect(await visit.read('https://example.com/a', true)).toStrictEqual({ state: 'failed' });
    expect(await visit.listed('https://example.com/')).toStrictEqual({ pages: [], isWhole: false });
    expect(offline.mock.calls.map(([url]) => url)).toStrictEqual([
      'https://example.com/robots.txt',
      'https://example.com/a',
      'https://example.com/sitemap.xml',
    ]);
  });
});

describe('what a page asks machines', () => {
  const HTML = 'text/html';
  const PAGE = '<p>Text. <a href="/b">B</a></p>';

  it.each([
    ['its first lines', { body: `<meta name="robots" content="NOINDEX, follow">${PAGE}` }],
    [
      'its first lines without commas',
      { body: `<meta name="robots" content="noindex follow">${PAGE}` },
    ],
    ['its first lines to us', { body: `<meta name="WebsiteAssistant" content="noindex">${PAGE}` }],
    ['its headers', { headers: { 'content-type': HTML, 'x-robots-tag': 'noindex' }, body: PAGE }],
    [
      'its headers to us',
      {
        headers: {
          'content-type': HTML,
          'x-robots-tag': 'googlebot: nofollow, websiteassistant: noindex',
        },
        body: PAGE,
      },
    ],
  ])('in %s is not to read it', async (_, answer) => {
    const { origin, read } = await websiteOf({ '/a': answer });
    expect(await read('/a')).toStrictEqual({ state: 'not allowed', links: [`${origin}/b`] });
  });

  it.each([
    'nofollow',
    'max-snippet: 20, nofollow',
    'max-snippet   :   20   nofollow',
    'max-snippet:-1 nofollow',
    'max-image-preview: large nofollow',
    'websiteassistant: noarchive, nofollow',
    'unavailable_after: Tue, 25 Jun 2030 15:00:00 GMT, nofollow',
  ])('is not to follow its links: %s', async (tag) => {
    const headers = { 'content-type': HTML, 'x-robots-tag': tag };
    const { read } = await websiteOf({ '/a': { headers, body: PAGE } });
    expect(await read('/a')).toMatchObject({ state: 'read', links: [] });
  });

  it.each(['googlebot: noindex', 'max-image-preview: none', 'all'])(
    'can be nothing for us: %s',
    async (tag) => {
      const headers = { 'content-type': HTML, 'x-robots-tag': tag };
      const body = `<meta name="robots" content="index, max-image-preview:none">${PAGE}`;
      const { origin, read } = await websiteOf({ '/a': { headers, body } });
      expect(await read('/a')).toMatchObject({ state: 'read', links: [`${origin}/b`] });
    },
  );
});

describe('a wish', () => {
  it('is found also behind more spaces than anybody could count twice', async () => {
    const body = `<meta name="robots" content="noindex${' '.repeat(150_000)}all"><p>Text.</p>`;
    const { read } = await websiteOf({ '/a': { body } });
    expect(await read('/a')).toStrictEqual({ state: 'not allowed', links: [] });
  });
});

describe('a wish that comes after one for another machine', () => {
  it('counts for us too, because two headers arrive as one', async () => {
    const headers = new Headers({ 'content-type': 'text/html' });
    headers.append('x-robots-tag', 'googlebot: noarchive');
    headers.append('x-robots-tag', 'noindex');
    const { read } = await websiteOf({
      '/a': { headers: Object.fromEntries(headers), body: '<p>Text.</p>' },
    });
    expect(await read('/a')).toStrictEqual({ state: 'not allowed', links: [] });
  });
});

describe('a page that has another address', () => {
  it('names it when it moved, and nobody goes there by itself', async () => {
    const { asked, origin, read } = await websiteOf({
      '/old': { status: 301, headers: { location: '/new' } },
      '/new': '<p>Text.</p>',
    });
    expect(await read('/old')).toStrictEqual({ state: 'moved', to: `${origin}/new` });
    expect(asked).toStrictEqual(['/robots.txt', '/old']);
  });

  it.each([
    'http://',
    '',
    '/old',
    '/old#top',
    // For us this is the same page.
    '/old?utm_source=x',
    'file:///etc/passwd',
    'https://me:secret@example.com/',
  ])('is broken when it leads to "%s"', async (location) => {
    const { read } = await websiteOf({ '/old': { status: 301, headers: { location } } });
    expect(await read('/old')).toStrictEqual({ state: 'failed' });
  });

  it('is the same with other letters in its address', async () => {
    const { read } = await websiteOf({ '/b%C4%83uturi': '<p>Text.</p>' });
    expect(await read('/băuturi#sus')).toMatchObject({ state: 'read' });
  });

  it('names it when it says that it is a copy', async () => {
    const page = '<link rel="alternate Canonical" href="/a"><p>Text.</p>';
    const { origin, read } = await websiteOf({ '/a?sort=price': page, '/a': page });
    expect(await read('/a?sort=price')).toMatchObject({ body: 'Text.', sameAs: `${origin}/a` });
    expect(await read('/a')).toMatchObject({ body: 'Text.', sameAs: null });
  });

  it('names none when it only seems to say so', async () => {
    const page = '<link rel="non-canonical" href="/b"><p>Text.</p>';
    const { read } = await websiteOf({ '/a': page });
    expect(await read('/a')).toMatchObject({ sameAs: null });
  });

  it('is no copy of itself, whatever is added to follow visitors', async () => {
    const { read } = await websiteOf({
      '/a': '<link rel="canonical" href="/a?utm_source=x"><p>Text.</p>',
    });
    expect(await read('/a')).toMatchObject({ sameAs: null });
  });

  it.each(['ftp://example.com/a', 'http://', ''])('names none in "%s"', async (canonical) => {
    const { read } = await websiteOf({
      '/a': `<link rel="canonical" href="${canonical}"><p>Text.</p>`,
    });
    expect(await read('/a')).toMatchObject({ sameAs: null });
  });
});

describe('the links of a page', () => {
  it('are full addresses, each one once, also from its menu', async () => {
    const { origin, read } = await websiteOf({
      '/a/b': `<nav><a href="../c">C</a></nav><p>Text. <a href="/d#part">D</a> <a href="/d">D</a>
        <a href="https://other.example/">Other</a> <a href="mailto:a@example.ro">Mail</a> <a rel="nofollow" href="/login">Login</a> <a href="http://">?</a>
        <a href="tel:0700000011">Call</a> <a href="javascript:void(0)">Open</a></p>`,
    });
    expect(await read('/a/b')).toMatchObject({
      links: [`${origin}/c`, `${origin}/d`, 'https://other.example/'],
    });
  });

  it('are none that only writes to somebody, and all that machines may follow', async () => {
    const { origin, read } = await websiteOf({
      '/a': `<p>Text. <a href="/cdn-cgi/l/email-protection#107150723e627f">Mail</a>
        <a rel="NoFollow noopener" href="/b">B</a> <a rel="ugc-nofollow" href="/c">C</a></p>`,
    });
    expect(await read('/a')).toMatchObject({ links: [`${origin}/c`] });
  });

  it('are all of them, so that none of the website is lost behind the others', async () => {
    const others = Array.from({ length: 3000 }, (_, index) => `<a href="/en/${index}">1</a>`);
    const { origin, read } = await websiteOf({
      '/ro/': `${others.join('')}<a href="/ro/servicii">Servicii</a>`,
    });
    const page = await read('/ro/');
    expect(page).toHaveProperty('links.length', 3001);
    expect(page).toHaveProperty('links.3000', `${origin}/ro/servicii`);
  });

  it('begin where the page says, also when it says first how they open', async () => {
    const page = '<base target="_blank"><base href="/ro/"><p>Text. <a href="a">A</a></p>';
    const { origin, read } = await websiteOf({ '/b': page });
    expect(await read('/b')).toMatchObject({ links: [`${origin}/ro/a`] });
  });
});

describe('the letters of a page', () => {
  // "Preț" as computers in Romania wrote it twenty years ago.
  const old = Uint8Array.from([...new TextEncoder().encode('<p>Pre'), 254]);

  it.each([
    ['its headers', { headers: { 'content-type': 'text/html; charset=iso-8859-2' }, body: old }],
    [
      'its first lines',
      {
        headers: { 'content-type': 'text/html' },
        body: Uint8Array.from([
          ...new TextEncoder().encode('<meta charset="windows-1250">'),
          ...old,
        ]),
      },
    ],
  ])('are read as %s say', async (_, answer) => {
    const { read } = await websiteOf({ '/page': answer });
    expect(await read('/page')).toMatchObject({ body: 'Preţ' });
  });

  it('are the usual ones when only a comment or a script names others', async () => {
    const body =
      '<!-- > <meta charset="windows-1250"> --><script charset="windows-1250"></script><p>Preț</p>';
    const { read } = await websiteOf({ '/a': { headers: { 'content-type': 'text/html' }, body } });
    expect(await read('/a')).toMatchObject({ body: 'Preț' });
  });

  it('are the usual ones when the first of them says so', async () => {
    const headers = { 'content-type': 'text/html; charset=windows-1250' };
    const { read } = await websiteOf({ '/a': { headers, body: '\uFEFF<p>Preț</p>' } });
    expect(await read('/a')).toMatchObject({ body: 'Preț' });
  });

  it('are the usual ones when it names something unknown', async () => {
    const headers = { 'content-type': 'text/html; charset=nonsense' };
    const { read } = await websiteOf({ '/page': { headers, body: '<p>Preț</p>' } });
    expect(await read('/page')).toMatchObject({ body: 'Preț' });
  });
});
