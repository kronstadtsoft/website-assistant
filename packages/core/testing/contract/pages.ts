import { expect, it } from 'vitest';
import { DAY } from '../../src/shared/time.ts';
import { ADDRESS } from '../website.ts';
import {
  type Current,
  finishOf,
  givenChat,
  givenText,
  NOW,
  publicTexts,
  SITE,
  turnOf,
} from './given.ts';
import {
  FAILED,
  found,
  givenWebsite,
  MISSING,
  pagesOf,
  readsAll,
  statesOf,
  textOf,
  USED_FOR,
} from './given-website.ts';

const HOME = textOf('acasă');
const PIZZA = found('/meniu');

export function pageTests(current: Current): void {
  it('are what visitors get, behind the texts of staff', async () => {
    const { main, other } = current();
    const ana = await givenWebsite(main);
    await givenText(main, ana, { id: 'zz', title: 'Program', body: 'nouă' });
    await readsAll(main, { '/meniu': textOf('pizza'), '/gol': { state: 'no text', text: 'none' } });
    const { id, url } = PIZZA;
    expect(await publicTexts(main)).toStrictEqual([
      {
        kind: 'text',
        textId: 'zz',
        revision: 1,
        title: 'Program',
        body: 'nouă',
        url: null,
        isExact: false,
      },
      {
        kind: 'page',
        textId: id,
        revision: NOW,
        title: 'Despre pizza',
        body: 'pizza',
        url,
        isExact: false,
      },
    ]);
    expect(await main.websites.page(id, NOW)).toStrictEqual({
      id,
      site: SITE,
      url: `${ADDRESS}meniu`,
      state: 'read',
      title: 'Despre pizza',
      body: 'pizza',
      readAt: NOW,
      changedAt: NOW,
    });
    expect(await other.websites.page(id, NOW)).toBeNull();
    expect(await main.websites.page('nothing', NOW)).toBeNull();
  });

  it('are another revision only when their text is another one', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME, '/meniu': textOf('pizza') });
    const now = NOW + DAY;
    await readsAll(main, { '/': HOME, '/meniu': textOf('paste') }, { now });
    expect(await pagesOf(main)).toMatchObject({
      '/': { changedAt: NOW, title: 'Despre acasă' },
      '/meniu': { changedAt: now, title: 'Despre paste' },
    });
    expect(await main.websites.page(found('/').id, now)).toMatchObject({ readAt: now });
  });

  it('take an answer back that came from a text which is not there any more', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME, '/meniu': textOf('pizza') });
    const visitor = await givenChat(main);
    const behind = [found('/'), PIZZA].map(({ id }) => ({ textId: id, revision: NOW }));
    await main.chats.begin(visitor, turnOf('t'));
    expect(await main.chats.finish(finishOf('t', 'Pizza.', { behind }))).toMatchObject({
      outcome: 'answered',
    });
    await main.chats.begin(visitor, turnOf('u'));
    await readsAll(main, { '/': HOME, '/meniu': textOf('paste') }, { now: NOW + DAY });
    expect(await main.chats.finish(finishOf('u', 'Pizza.', { behind }))).toMatchObject({
      answer: null,
      outcome: 'fallback',
    });
  });

  it('lose their text at once when they are gone, and keep it for a while when they do not answer', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME, '/a': textOf('a'), '/b': textOf('b') });
    const now = NOW + USED_FOR - 1;
    await readsAll(main, { '/': HOME, '/a': MISSING, '/b': FAILED }, { now });
    expect(await pagesOf(main, now)).toMatchObject({
      '/': { state: 'read', title: 'Despre acasă' },
      '/a': { state: 'missing', title: null, changedAt: null },
      '/b': { state: 'failed', title: 'Despre b' },
    });
    // Nobody gets it after its time, whether the timer has deleted it or not.
    expect(await pagesOf(main, now + 1)).toMatchObject({ '/b': { state: 'failed', title: null } });
    expect((await publicTexts(main, { now: now + 1 })).map(({ body }) => body)).toStrictEqual([
      'acasă',
    ]);
    expect(await main.websites.expire(now)).toBe(0);
    expect(await main.websites.expire(now + 1)).toBe(1);
    expect(await main.websites.page(found('/b').id, NOW)).toMatchObject({ body: null });
  });

  it('nobody has read a page whose text is too old', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME });
    expect(await statesOf(main, NOW + USED_FOR)).toStrictEqual({ '/': 'waiting' });
    expect(await main.rounds.pages(SITE, NOW + USED_FOR)).toMatchObject([{ text: null }]);
    expect(await main.websites.read(SITE, NOW + USED_FOR)).toMatchObject({ isUsed: false });
  });

  it('have their text again when they are read after it was deleted for its age', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME });
    const now = NOW + USED_FOR;
    await main.websites.expire(now);
    await readsAll(main, { '/': HOME }, { now });
    expect(await pagesOf(main, now)).toMatchObject({ '/': { state: 'read', changedAt: now } });
  });

  it('go when they are not on the website any more', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME, '/vechi': textOf('vechi') });
    await readsAll(main, { '/': HOME }, { now: NOW + DAY, gone: [found('/vechi').id] });
    expect(Object.keys(await pagesOf(main))).toStrictEqual(['/']);
    expect(await publicTexts(main)).toHaveLength(1);
  });

  it('stay when nothing of the website can be read, and staff see since when', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/': HOME });
    expect(await main.websites.failing()).toStrictEqual([]);
    const [first, second] = [NOW + DAY, NOW + 2 * DAY];
    await readsAll(main, { '/': FAILED }, { now: first, wentWell: false });
    await readsAll(main, { '/': FAILED }, { now: second, wentWell: false, skipped: 7 });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({
      readAt: NOW,
      failingSince: first,
      workedAt: second,
      skipped: 7,
      isUsed: true,
    });
    expect(await main.websites.failing()).toStrictEqual([{ site: SITE, since: first }]);
    await readsAll(main, { '/': HOME }, { now: NOW + 3 * DAY });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({
      readAt: NOW + 3 * DAY,
      failingSince: null,
      skipped: 0,
    });
  });
}
