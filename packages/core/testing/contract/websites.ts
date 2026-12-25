import { expect, it } from 'vitest';
import { DAY } from '../../src/shared/time.ts';
import { everythingIn } from '../everything.ts';
import { sampleWebsite } from '../samples.ts';
import { ADDRESS } from '../website.ts';
import { actOf, type Current, givenSite, JOB, NOW, publicTexts, SITE } from './given.ts';
import { givenEva, restore, restored } from './given-backup.ts';
import { found, givenWebsite, readsAll, saves, statesOf, takes, textOf } from './given-website.ts';

const MENU = { '/': textOf('acasă'), '/meniu': textOf('pizza') };
const OTHER = 'https://other.example.com/';

export function websiteTests(current: Current): void {
  it('a new site reads none, and there is no website without a site', async () => {
    const { main } = current();
    await givenSite(main);
    expect(await main.websites.read(SITE, NOW)).toStrictEqual({
      settings: null,
      saved: 0,
      isAtWork: false,
      nextAt: 0,
      beganAt: null,
      workedAt: null,
      readAt: null,
      failingSince: null,
      skipped: 0,
      isUsed: false,
    });
    expect(await main.websites.read('nothing', NOW)).toBeNull();
    expect(await main.websites.pages(SITE, NOW)).toStrictEqual([]);
  });

  it('keeps what staff decide, if they have seen what was there', async () => {
    const { main, other } = current();
    const ana = await givenWebsite(main, { leaveOut: ['/blog/*'], rhythm: 'week' });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({
      settings: { address: ADDRESS, leaveOut: ['/blog/*'], rhythm: 'week' },
      saved: 1,
      nextAt: NOW,
    });
    await expect(saves(main, ana, 0, {})).rejects.toThrow('changed');
    await saves(main, ana, 1, { address: OTHER });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({
      settings: { address: OTHER, leaveOut: [], rhythm: 'day' },
      saved: 2,
    });
    expect(await other.websites.read(SITE, NOW)).toBeNull();
  });

  it('writes down who changed it, with its address', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await main.websites.readNow(actOf(ana, NOW + 1), { site: SITE, expected: 1 });
    await saves(main, ana, 1, null);
    const { entries } = await main.audit.list(null, 100);
    const changes = entries.filter(({ action }) => action.startsWith('website.'));
    const target = { id: SITE, name: ADDRESS };
    expect(changes.map((entry) => [entry.action, entry.target])).toStrictEqual([
      ['website.read', target],
      ['website.removed', target],
      ['website.saved', target],
    ]);
  });

  it('can be asked to read none where none is read', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    await saves(main, ana, 0, null);
    expect(await main.websites.read(SITE, NOW)).toMatchObject({ settings: null, saved: 1 });
  });

  it('needs a site, and a website to read one', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    const change = { site: 'nothing', expected: 0, settings: sampleWebsite() };
    await expect(main.websites.save(actOf(ana), change)).rejects.toThrow('not found');
    const none = { site: SITE, expected: 0 };
    await expect(main.websites.readNow(actOf(ana), none)).rejects.toThrow('not found');
  });

  it('is read at once only as whoever asks has seen it', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await readsAll(main, MENU);
    await saves(main, ana, 1, { address: OTHER });
    const old = { site: SITE, expected: 1 };
    await expect(main.websites.readNow(actOf(ana), old)).rejects.toThrow('changed');
    await saves(main, ana, 2, null);
    const stopped = { site: SITE, expected: 3 };
    await expect(main.websites.readNow(actOf(ana), stopped)).rejects.toThrow('not found');
  });

  it('takes the pages off at once that are left out, and reads them again when they are wanted', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await readsAll(main, {
      '/blog/': textOf('noutăți'),
      '/blog/iarna': textOf('iarnă'),
      '/blogger': textOf('autor'),
      '/meniu/': textOf('pizza'),
      '/meniu/vechi': textOf('vechi'),
    });
    await saves(main, ana, 1, { leaveOut: ['/blog/*', '/meniu'] });
    expect(await statesOf(main)).toStrictEqual({
      '/blog/': 'left out',
      '/blog/iarna': 'left out',
      '/blogger': 'read',
      '/meniu/': 'left out',
      '/meniu/vechi': 'read',
    });
    expect((await publicTexts(main)).map(({ body }) => body).toSorted()).toStrictEqual([
      'autor',
      'vechi',
    ]);
    await saves(main, ana, 2, { leaveOut: ['/blog/iarna'] });
    expect(await statesOf(main)).toMatchObject({
      '/blog/': 'waiting',
      '/blog/iarna': 'left out',
      '/meniu/': 'waiting',
    });
  });

  it('forgets every page when no website is read any more', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await readsAll(main, { ...MENU, '/poza': { state: 'not a page', text: 'none' } });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({ isUsed: true });
    await saves(main, ana, 1, null);
    expect(await main.websites.read(SITE, NOW)).toMatchObject({
      settings: null,
      saved: 2,
      readAt: null,
      workedAt: null,
      isUsed: false,
    });
    expect(await main.websites.pages(SITE, NOW)).toStrictEqual([]);
    expect(await publicTexts(main)).toStrictEqual([]);
    expect(await main.rounds.take('run', NOW + DAY, NOW + 2 * DAY)).toBeNull();
  });

  it('keeps the pages of an earlier address until the new one was read', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await readsAll(main, MENU);
    // The rules are about the new website, also where it has the same paths, and also when staff change them later.
    await saves(main, ana, 1, { address: OTHER, leaveOut: ['/meniu'] });
    await saves(main, ana, 2, { address: OTHER, leaveOut: ['/meniu', '/'] });
    expect(await statesOf(main)).toStrictEqual({ '/': 'read', '/meniu': 'read' });
    expect(await main.websites.page(found('/meniu').id, NOW)).toMatchObject({ state: 'read' });
    expect(await publicTexts(main)).toHaveLength(2);
  });

  it.each([`${ADDRESS}en/`, 'https://www.shop.example.com/en', `${ADDRESS}en/index.html`])(
    'takes off what is left out when its address becomes %s',
    async (address) => {
      const { main } = current();
      const ana = await givenWebsite(main);
      await readsAll(main, { '/meniu': textOf('pizza'), '/en/menu': textOf('pasta') });
      await saves(main, ana, 1, { address, leaveOut: ['/en/menu', '/meniu'] });
      expect(await statesOf(main)).toStrictEqual({ '/meniu': 'read', '/en/menu': 'left out' });
      expect((await publicTexts(main)).map(({ body }) => body)).toStrictEqual(['pizza']);
    },
  );

  it('forgets how many pages were left out when the address is another one', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await readsAll(main, MENU, { skipped: 7 });
    await saves(main, ana, 1, { rhythm: 'week' });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({ skipped: 7 });
    await saves(main, ana, 2, { address: OTHER });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({ skipped: 0 });
  });

  it('is in a backup without its pages, and is read again after the restore', async () => {
    const { main, other } = current();
    await givenWebsite(main, { leaveOut: ['/blog/*'] });
    await readsAll(main, MENU);
    expect(JSON.stringify(await everythingIn(main))).not.toContain('pizza');
    await restored(main, other);
    expect(await other.websites.read(SITE, NOW)).toMatchObject({
      settings: { address: ADDRESS, leaveOut: ['/blog/*'] },
      saved: 1,
      readAt: null,
    });
    expect(await other.websites.pages(SITE, NOW)).toStrictEqual([]);
    expect(await takes(other)).toMatchObject({ site: SITE, number: 1 });
  });

  it('is read while a backup is made, and not while one is restored', async () => {
    const { main, other } = current();
    await givenWebsite(main);
    await main.backup.begin(null, JOB);
    expect(await takes(main)).toMatchObject({ site: SITE });
    await restore(main, other, { eva: await givenEva(other) });
    expect(await other.websites.read(SITE, NOW)).toMatchObject({ saved: 1 });
    expect(await other.rounds.take('run', NOW, NOW + 5)).toBeNull();
  });
}
