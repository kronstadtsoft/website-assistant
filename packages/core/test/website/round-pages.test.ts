import { describe, expect, it } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { MAX_WEBSITE } from '../../src/shared/values.ts';
import { type FoundPage, RANK } from '../../src/website/address.ts';
import { RoundPages } from '../../src/website/round-pages.ts';
import type { KnownPage, NewText, Round } from '../../src/website/round-store.ts';
import { ADDRESS, sampleWebsite } from '../../testing/index.ts';

const ROUND: Round = {
  run: 'run',
  site: 'shop',
  number: 5,
  settings: sampleWebsite(),
  beganAt: 0,
  list: 'whole',
};

const START: FoundPage = { url: ADDRESS, rank: RANK.start };

function urlOf(path: string): string {
  return new URL(path, ADDRESS).href;
}

function far(...paths: string[]): FoundPage[] {
  return paths.map((path) => ({ url: urlOf(path), rank: RANK.far }));
}

/** As many pages as somebody wants, `/0`, `/1` and so on. */
function many(count: number): FoundPage[] {
  return far(...Array.from({ length: count }, (_, index) => `/${index}`));
}

/** What a run got of a page. */
const READ = { state: 'read', text: null, isPartial: false, original: null } as const;

function textOf(body: string): NewText {
  return { title: '', body, hash: body };
}

/** A page of the last round, with a text unless `more` says something else. */
function known(path: string, more: Partial<KnownPage> = {}): KnownPage {
  return {
    id: path,
    url: urlOf(path),
    rank: RANK.far,
    state: 'read',
    found: 4,
    tried: 4,
    tries: 0,
    done: 4,
    text: { title: path, hash: path, letters: 10 },
    ...more,
  };
}

/** One that this round has read. */
function done(path: string, more: Partial<KnownPage> = {}): KnownPage {
  return known(path, { found: 5, tried: 5, done: 5, ...more });
}

let ids = 0;

function newId(): string {
  ids += 1;
  return `new-${ids}`;
}

function pathsOf(pages: FoundPage[]): string[] {
  return pages.map(({ url }) => url.slice(ADDRESS.length - 1));
}

/** Reads all that is left, each with its own text. */
function readAll(pages: RoundPages): string[] {
  const read: string[] = [];
  for (let next = pages.next(10); next.length > 0; next = pages.next(10)) {
    for (const page of next) {
      pages.finish(page, { ...READ, text: textOf(page.url) });
      read.push(...pathsOf([page]));
    }
  }
  return read;
}

describe('the order in a round', () => {
  it('begins with the start page alone, and goes on with short addresses', () => {
    const pages = new RoundPages(ROUND, []);
    const views = { url: urlOf('/a?page=2'), rank: RANK.last };
    pages.list([...far('/a-long-one', '/b'), views, START], true, newId);
    expect(pathsOf(pages.next(10))).toStrictEqual(['/']);
    expect(pathsOf(pages.next(10))).toStrictEqual(['/']);
    // Now runs have broken off on it twice.
    expect(pathsOf(pages.next(2))).toStrictEqual(['/b', '/a-long-one']);
  });

  it('goes to where the start page leads before all others', () => {
    const pages = new RoundPages(ROUND, []);
    pages.list([START, ...far('/a')], true, newId);
    for (const start of pages.next(10)) {
      pages.finish(start, { ...READ, state: 'moved' });
    }
    pages.add([{ url: urlOf('/ro'), rank: RANK.start }], newId);
    expect(pathsOf(pages.next(10))).toStrictEqual(['/ro']);
  });

  it('takes a page nearer that seemed to be far, and never farther', () => {
    const pages = new RoundPages(ROUND, []);
    pages.list(far('/a', '/b'), true, newId);
    const near = { url: urlOf('/b'), rank: RANK.near };
    expect(pages.add([near, ...far('/c')], newId)).toMatchObject([
      { url: urlOf('/b'), rank: RANK.near },
      { url: urlOf('/c'), rank: RANK.far },
    ]);
    expect(pages.add([...far('/b'), near], newId)).toStrictEqual([]);
    expect(pathsOf(pages.next(3))).toStrictEqual(['/b', '/a', '/c']);
  });

  it('gives every new page its own identifier once, also when it is there twice', () => {
    const pages = new RoundPages(ROUND, [known('/a')]);
    const added = pages.add(far('/a', '/b', '/b'), newId);
    expect(added).toHaveLength(2);
    expect(added).toMatchObject([{ id: '/a' }, { url: urlOf('/b') }]);
  });

  it('goes on where another run stopped, and tries a page at most twice', () => {
    const pages = new RoundPages(ROUND, [
      done('/a'),
      known('/b', { found: 5, tried: 5, tries: 1 }),
      known('/c', { found: 5, tried: 5, tries: 2 }),
      // The tries of the last round do not count.
      known('/d', { found: 5, tried: 4, tries: 2 }),
      known('/e'),
    ]);
    // A run broke off on one of them, so that one comes last and alone.
    expect(pages.next(10)).toMatchObject([{ id: '/d', tried: 5, tries: 1 }]);
    pages.finish(must(pages.next(1)[0]), { ...READ, text: textOf('d') });
    expect(pages.givenUp.map(({ id }) => id)).toStrictEqual(['/c']);
  });
});

describe('what staff left out', () => {
  const settings = sampleWebsite({ leaveOut: ['/', '/lista', '/blog/*'] });

  it('is read only for its links, when it is one page', () => {
    const pages = new RoundPages({ ...ROUND, settings }, []);
    pages.list([START, ...far('/lista', '/blog/a')], true, newId);
    for (const path of ['/', '/lista']) {
      const next = pages.next(10);
      expect(pathsOf(next)).toStrictEqual([path]);
      for (const page of next) {
        expect(pages.finish(page, { ...READ, text: textOf(path) })).toMatchObject({ text: 'none' });
      }
    }
    expect(pages.next(10)).toStrictEqual([]);
    expect(pages.wentWell).toBe(true);
    expect(pages.skipped).toBe(0);
  });

  it('comes last when there are too many pages', () => {
    const pages = new RoundPages({ ...ROUND, settings }, []);
    const blog = Array.from({ length: MAX_WEBSITE.listed }, (_, index) => `/blog/${index}`);
    const added = pages.list(far(...blog, '/a-page-that-matters'), true, newId);
    expect(pathsOf(added)).toContain('/a-page-that-matters');
  });

  it('is read again in the same round when they take it back, and tried at most twice', () => {
    const pages = new RoundPages(ROUND, [done('/a', { text: null }), done('/b')]);
    expect(pathsOf(pages.next(10))).toStrictEqual(['/a']);
    expect(pathsOf(pages.next(10))).toStrictEqual(['/a']);
    expect(pages.next(10)).toStrictEqual([]);
  });
});

/** Without a title, as the texts here are. */
const SAME = { title: '', hash: 'same', letters: 4 };

describe('a copy', () => {
  it('has the same text as another page of this round', () => {
    const pages = new RoundPages(ROUND, [done('/a', { text: SAME })]);
    pages.add(far('/b'), newId);
    for (const page of pages.next(1)) {
      expect(pages.finish(page, { ...READ, text: textOf('same') })).toMatchObject({
        state: 'copy',
        text: 'none',
      });
    }
  });

  it('is none when only the last round has read the other one', () => {
    const pages = new RoundPages(ROUND, [done('/a', { state: 'failed', text: SAME })]);
    pages.add(far('/b'), newId);
    const [page] = pages.next(1);
    expect(pages.finish(must(page), { ...READ, text: textOf('same') })).toMatchObject({
      state: 'read',
    });
  });

  it('is none when the other one has another text by now, or is gone', () => {
    const pages = new RoundPages(ROUND, [
      known('/a', { text: SAME }),
      known('/old', { text: SAME }),
    ]);
    pages.add(far('/a', '/b'), newId);
    const [first, second] = pages.next(2);
    expect(pages.finish(must(first), { ...READ, text: textOf('other') })).toMatchObject({
      state: 'read',
    });
    expect(pages.finish(must(second), { ...READ, text: textOf('same') })).toMatchObject({
      state: 'read',
      text: { hash: 'same' },
    });
  });
});

describe('a page that names another one as its original', () => {
  const read = { ...READ, text: textOf('b'), original: urlOf('/a') };

  it.each([
    ['is a copy when that one was read', done('/a', { text: SAME }), 'copy'],
    ['is none when that one has another title', done('/a'), 'read'],
    ['is none when that one is not read yet', known('/a', { found: 5, text: SAME }), 'read'],
    [
      'is none when only the last round has read that one',
      done('/a', { state: 'failed', text: SAME }),
      'read',
    ],
    ['is none when nobody knows that one', known('/other', { text: SAME }), 'read'],
  ])('%s', (_, other, state) => {
    const pages = new RoundPages(ROUND, [other, known('/b', { found: 5 })]);
    expect(pages.finish(must(pages.next(9).at(-1)), read)).toMatchObject({ state });
  });
});

describe('the text of a page', () => {
  it.each([
    ['is what stands there now', 'read', textOf('new'), textOf('new')],
    ['stays for now', 'failed', null, 'old'],
    ['stays for now, too', 'refused', null, 'old'],
    ['is gone', 'missing', null, 'none'],
    ['may not be read any more', 'not allowed', null, 'none'],
  ] as const)('%s', (_, state, text, result) => {
    const pages = new RoundPages(ROUND, [known('/a')]);
    pages.add(far('/a'), newId);
    const [page] = pages.next(1);
    expect(pages.finish(must(page), { ...READ, state, text })).toStrictEqual({
      state,
      text: result,
      outdated: [],
    });
  });
});

describe('the limits', () => {
  it('leave out what comes after 500 pages', () => {
    const pages = new RoundPages(ROUND, []);
    pages.list([START, ...many(520)], true, newId);
    expect(readAll(pages)).toHaveLength(MAX_WEBSITE.read);
    expect(pages.skipped).toBe(21);
    // Nobody can say what stands behind the ones that were not read.
    expect(pages.gone).toStrictEqual([]);
  });

  it('leave room among 2000 for the pages that others lead to', () => {
    const pages = new RoundPages(ROUND, []);
    expect(pages.list([...many(2500), START], true, newId)).toHaveLength(MAX_WEBSITE.listed);
    expect(pathsOf(pages.next(1))).toStrictEqual(['/']);
    const near = Array.from({ length: 600 }, (_, index) => ({
      url: urlOf(`/near-${index}`),
      rank: RANK.near,
    }));
    expect(pages.add(near, newId)).toHaveLength(MAX_WEBSITE.found - MAX_WEBSITE.listed);
    // One that is known can still come nearer.
    expect(pages.add([{ url: urlOf('/7'), rank: RANK.near }], newId)).toHaveLength(1);
  });

  it('stop before all texts together are too long', () => {
    const letters = MAX_WEBSITE.body;
    const read = Array.from({ length: MAX_WEBSITE.all / letters - 1 }, (_, index) =>
      done(`/done-${index}`, { text: { title: '', hash: `${index}`, letters } }),
    );
    const pages = new RoundPages(ROUND, read);
    pages.add(far('/a', '/b'), newId);
    const [last, ...others] = pages.next(2);
    expect(others).toStrictEqual([]);
    expect(pages.finish(must(last), { ...READ, text: textOf('x'.repeat(letters)) })).toMatchObject({
      state: 'read',
    });
    expect(pages.next(1)).toStrictEqual([]);
    expect(pages.skipped).toBe(1);
  });

  it('make room for a new text, first where nobody has found the page again', () => {
    const letters = MAX_WEBSITE.all / 5;
    const text = { title: '', hash: 'old', letters };
    const pages = new RoundPages(ROUND, [
      known('/here', { found: 5, text }),
      ...['/a', '/b', '/c', '/d'].map((path) => known(path, { text })),
    ]);
    const added = pages.add([START], newId);
    expect(added).toHaveLength(1);
    const [start] = pages.next(1);
    expect(pages.finish(must(start), { ...READ, text: textOf('new') }).outdated).toStrictEqual([
      '/d',
    ]);
    expect(pages.unconfirmed.map(({ id }) => id)).toStrictEqual(['/here', '/a', '/b', '/c']);
  });
});

describe('the end of a round', () => {
  const OLD = 'https://old.example.com/a';

  it('gives up the pages that are not on the website any more', () => {
    const pages = new RoundPages(ROUND, [done('/'), known('/a'), known('/b', { text: null })]);
    expect(pages.gone).toStrictEqual(['/a', '/b']);
  });

  it.each([
    ['its own list is broken', { list: 'broken' }, done('/x')],
    ['a page does not answer', {}, done('/x', { state: 'failed' })],
    ['a page refuses us', {}, done('/x', { state: 'refused' })],
    ['a page was not read', {}, known('/x', { found: 5, tried: 5, tries: 2 })],
  ] as const)('keeps their texts when %s', (_, more, page) => {
    const round: Round = { ...ROUND, ...more };
    const pages = new RoundPages(round, [
      done('/'),
      page,
      known('/a'),
      known('/b', { text: null }),
      known('/old', { url: OLD }),
    ]);
    // Without a text there is nothing to keep, and the earlier address does not count any more.
    expect(pages.gone).toStrictEqual(['/b', '/old']);
  });

  it('keeps all the texts when nothing could be read', () => {
    const pages = new RoundPages(ROUND, [
      done('/', { state: 'no text', text: null }),
      // Staff left out the page that it names as its original.
      done('/x', { state: 'copy', text: null }),
      known('/a'),
      known('/b', { text: null }),
      known('/old', { url: OLD }),
    ]);
    expect(pages.wentWell).toBe(false);
    expect(pages.gone).toStrictEqual(['/b']);
  });
});
