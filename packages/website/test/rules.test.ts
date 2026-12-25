import { must } from '@website-assistant/core/must';
import robotsParser from 'robots-parser';
import { describe, expect, it, vi } from 'vitest';
import { PLAIN, websiteOf } from './website.ts';

vi.mock(import('robots-parser'), { spy: true });

describe('the rules of a website', () => {
  it('are asked for once, and kept', async () => {
    const { asked, read } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'User-agent: *\nDisallow: /private' },
      '/private/a': '<p>Text.</p>',
      '/a': '<p>Text.</p>',
    });
    expect(await read('/private/a')).toStrictEqual({ state: 'not allowed', links: [] });
    expect(await read('/a')).toMatchObject({ state: 'read' });
    expect(asked).toStrictEqual(['/robots.txt', '/a']);
  });

  it('can name this reader', async () => {
    const body = 'User-agent: *\nDisallow: /\n\nUser-agent: WebsiteAssistant\nAllow: /';
    const { read } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body },
      '/a': '<p>Text.</p>',
    });
    expect(await read('/a')).toMatchObject({ state: 'read' });
  });

  it('forbid everything while they cannot be read', async () => {
    const { asked, read, listed } = await websiteOf({
      '/robots.txt': { status: 503 },
      '/a': '<p>Text.</p>',
    });
    expect(await read('/a')).toStrictEqual({ state: 'failed' });
    expect(await listed()).toStrictEqual({ pages: [], isWhole: false });
    expect(asked).toStrictEqual(['/robots.txt']);
  });

  it('say which pages may be read, before anybody asks for one', async () => {
    const { allows, asked } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: 'User-agent: *\nDisallow: /private' },
    });
    expect([await allows('/private/a'), await allows('/a')]).toStrictEqual([false, true]);
    expect(asked).toStrictEqual(['/robots.txt']);
    const { allows: allowsNow } = await websiteOf({ '/robots.txt': { status: 503 } });
    expect(await allowsNow('/a')).toBe(true);
  });

  it.each([429, 500])('forbid everything after the answer %i', async (status) => {
    const { read } = await websiteOf({ '/robots.txt': { status }, '/a': '<p>Text.</p>' });
    expect(await read('/a')).toStrictEqual({ state: 'failed' });
  });

  it.each([401, 403, 404, 451])('forbid nothing after the answer %i', async (status) => {
    const { read } = await websiteOf({ '/robots.txt': { status }, '/a': '<p>Text.</p>' });
    expect(await read('/a')).toMatchObject({ state: 'read' });
  });

  it('do not keep the text of a website that was closed as a whole', async () => {
    const { read } = await websiteOf({ '/robots.txt': { status: 401 }, '/a': { status: 401 } });
    expect(await read('/a')).toStrictEqual({ state: 'not allowed', links: [] });
  });

  it.each(['application/octet-stream', 'text/x-robots'])(
    'are the same when they call themselves %s, and wherever they are',
    async (type) => {
      const { read } = await websiteOf({
        '/robots.txt': { status: 302, headers: { location: '/1' } },
        '/1': { status: 302, headers: { location: '/2' } },
        '/2': {
          headers: { 'content-type': type },
          body: 'User-agent: *\nDisallow: /',
        },
        '/a': '<p>Text.</p>',
      });
      expect(await read('/a')).toStrictEqual({ state: 'not allowed', links: [] });
    },
  );

  it('count where they are, whatever stands behind the question mark', async () => {
    const { read } = await websiteOf({
      '/robots.txt': { status: 302, headers: { location: '/rules?utm_source=x' } },
      '/rules?utm_source=x': { headers: PLAIN, body: 'User-agent: *\nDisallow: /' },
      '/a': '<p>Text.</p>',
    });
    expect(await read('/a')).toStrictEqual({ state: 'not allowed', links: [] });
  });

  it('are not looked for without end', async () => {
    const { asked, read } = await websiteOf({
      '/robots.txt': { status: 302, headers: { location: '/1' } },
      '/1': { status: 302, headers: { location: '/robots.txt' } },
      '/a': '<p>Text.</p>',
    });
    expect(await read('/a')).toStrictEqual({ state: 'failed' });
    expect(asked).toHaveLength(6);
  });
});

describe('the rules that are for this reader', () => {
  it.each([
    ['for all others', 'User-agent: other\nDisallow: /a\nUser-agent: *\nDisallow: /b', '/a', '/b'],
    [
      'in two places',
      'User-agent: WebsiteAssistant/2\nDisallow: /b\n\nUser-agent: websiteassistant\nDisallow: /c',
      '/a',
      '/c',
    ],
    [
      'for several at once',
      'User-agent: other\nSitemap: /1\nUser-agent: WebsiteAssistant\nDisallow: /b',
      '/a',
      '/b',
    ],
    [
      'with words behind them',
      ' user-agent : * # all\n DISALLOW : /b # not this\n#Disallow: /a',
      '/a',
      '/b',
    ],
    ['with a way out', 'User-agent: *\nDisallow: /b\nAllow: /b/a$', '/b/a', '/b/ab'],
  ])('can stand %s', async (_, body, open, closed) => {
    const { allows } = await websiteOf({ '/robots.txt': { headers: PLAIN, body } });
    expect([await allows(open), await allows(closed)]).toStrictEqual([true, false]);
  });

  it('can be that nothing is closed for it', async () => {
    const body = 'User-agent: *\nDisallow: /\n\nUser-agent: WebsiteAssistant\nDisallow:';
    const { allows } = await websiteOf({ '/robots.txt': { headers: PLAIN, body } });
    expect(await allows('/a')).toBe(true);
  });

  it('are all that is kept of a file for thousands of others', async () => {
    const names = Array.from(
      { length: 1000 },
      (_, index) => `User-agent: *\nUser-agent: a${index}`,
    );
    const rules = Array.from({ length: 1000 }, (_, index) => `Disallow: /${index}`);
    const { allows } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: [...names, ...rules].join('\n') },
    });
    expect(await allows('/7')).toBe(false);
    const [, kept] = must(vi.mocked(robotsParser).mock.lastCall);
    expect(kept.split('\n')).toHaveLength(1001);
  });

  it('close the website when there are too many', async () => {
    const rules = Array.from({ length: 5001 }, (_, index) => `Disallow: /${index}`);
    const { read } = await websiteOf({
      '/robots.txt': { headers: PLAIN, body: ['User-agent: *', ...rules].join('\n') },
      '/a': '<p>Text.</p>',
    });
    expect(await read('/a')).toStrictEqual({ state: 'failed' });
  });
});
