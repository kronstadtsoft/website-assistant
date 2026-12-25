import { expect, it } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import type { KnownPage, Round } from '../../src/website/round-store.ts';
import { sampleSettings, sampleWebsite } from '../samples.ts';
import { ADDRESS } from '../website.ts';
import { actOf, type Current, NOW, publicTexts, SITE } from './given.ts';
import {
  endOf,
  found,
  givenWebsite,
  readsAll,
  resultOf,
  saves,
  takes,
  textOf,
} from './given-website.ts';

const NOTHING = { found: [], outdated: [] };
const HOME = found('/', 0);

/** As a page is known that nobody has read. */
function newOne(path: string, more: Partial<KnownPage> = {}): KnownPage {
  const state = { found: 1, tried: 0, tries: 0, done: 0, state: 'waiting', text: null } as const;
  return { ...found(path), ...state, ...more };
}

export function roundTests(current: Current): void {
  it('one run at a time has a round, and another one after its time', async () => {
    const { main, other } = current();
    await givenWebsite(main);
    const taken = await Promise.all(
      Array.from({ length: 5 }, async (_, index) => main.rounds.take(`run${index}`, NOW, NOW + 5)),
    );
    expect(taken.filter((one) => one === 'busy')).toHaveLength(4);
    expect(taken).toContainEqual(
      expect.objectContaining({
        site: SITE,
        number: 1,
        settings: sampleWebsite(),
        beganAt: NOW,
        list: null,
      }),
    );
    expect(await other.rounds.take('run', NOW, NOW + 5)).toBeNull();
    expect(await main.rounds.take('late', NOW + 4, NOW + 9)).toBe('busy');
    const next = await main.rounds.take('late', NOW + 5, NOW + 9);
    expect(next).toMatchObject({ number: 1, beganAt: NOW, run: 'late' });
  });

  it('begins when it is time, or when somebody asks', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await readsAll(main, { '/': textOf('acasă') });
    expect(await main.websites.read(SITE, NOW)).toMatchObject({
      isAtWork: false,
      nextAt: NOW + DAY,
      readAt: NOW,
      beganAt: null,
    });
    expect(await main.rounds.take('run', NOW + DAY - 1, NOW + DAY)).toBeNull();
    await main.websites.readNow(actOf(ana, NOW + 9), { site: SITE, expected: 1 });
    expect(await main.websites.read(SITE, NOW + 9)).toMatchObject({ isAtWork: true });
    expect(await main.rounds.take('run', NOW + 9, NOW + DAY)).toMatchObject({ number: 2 });
  });

  it('keeps what is known about each page', async () => {
    const { main, other } = current();
    await givenWebsite(main);
    const { rounds } = main;
    const round = await takes(main);
    await rounds.begin(round, { found: [HOME, found('/a'), found('/b')], list: 'whole' });
    await rounds.try(round, [HOME.id, found('/a').id]);
    await rounds.save(round, resultOf(HOME.id, textOf('acasă')), {
      // One is nearer than it seemed.
      found: [found('/b', 1), found('/c')],
      outdated: [],
    });
    await rounds.try(round, [found('/a').id]);
    expect(new Set(await rounds.pages(SITE, NOW))).toStrictEqual(
      new Set([
        newOne('/', {
          rank: 0,
          tried: 1,
          done: 1,
          state: 'read',
          text: { title: 'Despre acasă', hash: 'hash acasă', letters: 5 },
        }),
        newOne('/a', { tried: 1, tries: 2 }),
        newOne('/b', { rank: 1 }),
        newOne('/c'),
      ]),
    );
    expect(await other.rounds.pages(SITE, NOW)).toStrictEqual([]);
  });

  it('counts the tries of each round from the beginning', async () => {
    const { main } = current();
    await givenWebsite(main);
    const { rounds } = main;
    await readsAll(main, { '/a': textOf('a') });
    const round = await takes(main, NOW + DAY);
    await rounds.begin(round, { found: [found('/a')], list: 'whole' });
    await rounds.try(round, [found('/a').id]);
    expect(await rounds.pages(SITE, NOW)).toMatchObject([
      { found: 2, tried: 2, tries: 1, done: 1, state: 'read' },
    ]);
  });

  it('a page does not become farther because two results come in another order', async () => {
    const { main } = current();
    await givenWebsite(main);
    const { rounds } = main;
    const round = await takes(main);
    await rounds.begin(round, { found: [HOME, found('/a')], list: 'whole' });
    for (const rank of [1, 2] as const) {
      const page = resultOf(HOME.id, textOf('acasă'));
      await rounds.save(round, page, { found: [found('/a', rank)], outdated: [] });
    }
    const pages = await rounds.pages(SITE, NOW);
    expect(must(pages.find(({ url }) => url.endsWith('/a'))).rank).toBe(1);
  });

  it('goes on where the last run stopped', async () => {
    const { main } = current();
    await givenWebsite(main);
    const { rounds } = main;
    const first = await takes(main);
    await rounds.begin(first, { found: [HOME], list: 'broken' });
    await rounds.leave(first, NOW + 1);
    expect(await main.websites.read(SITE, NOW)).toMatchObject({ workedAt: NOW + 1 });
    const second = await takes(main, NOW + 1);
    expect(second).toMatchObject({ number: 1, beganAt: NOW, list: 'broken' });
    await rounds.end(second, endOf());
    expect(await takes(main, NOW + DAY)).toMatchObject({ number: 2, list: null });
  });

  it('takes many pages at once', async () => {
    const { main } = current();
    await givenWebsite(main);
    const round = await takes(main);
    const pages = Array.from({ length: 505 }, (_, index) => found(`/${index}`));
    await main.rounds.begin(round, { found: pages, list: 'whole' });
    expect(await main.websites.pages(SITE, NOW)).toHaveLength(505);
  });

  it('gives up the texts that have to make room', async () => {
    const { main } = current();
    await givenWebsite(main);
    await readsAll(main, { '/a': textOf('a'), '/b': textOf('b') });
    const round = await takes(main, NOW + DAY);
    await main.rounds.begin(round, { found: [HOME], list: 'whole' });
    await main.rounds.save(round, resultOf(HOME.id, textOf('acasă')), {
      found: [],
      outdated: [found('/a').id],
    });
    expect((await publicTexts(main)).map(({ body }) => body).toSorted()).toStrictEqual([
      'acasă',
      'b',
    ]);
  });

  it('is over for a run that lost it, or whose settings are not the ones of today', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    const { rounds } = main;
    const lost = await takes(main);
    await takes(main, NOW + 5);
    const changed: () => Promise<Round> = async () => {
      const round = await takes(main, NOW + 99);
      await saves(main, ana, 1, { leaveOut: ['/blog/*'] });
      return round;
    };
    for (const round of [lost, await changed()]) {
      for (const act of [
        async () => rounds.begin(round, { found: [], list: 'whole' }),
        async () => rounds.try(round, ['a']),
        async () => rounds.save(round, resultOf('a', textOf('a')), NOTHING),
        async () => rounds.leave(round, NOW),
        async () => rounds.end(round, endOf()),
      ]) {
        await expect(act()).rejects.toThrow('changed');
      }
    }
    // The same round goes on with the new settings.
    expect(await takes(main, NOW + 99)).toMatchObject({
      number: 1,
      settings: { leaveOut: ['/blog/*'] },
    });
  });

  it('begins again when the address is another one', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    const round = await takes(main);
    await main.rounds.begin(round, { found: [HOME], list: 'whole' });
    await saves(main, ana, 1, { address: `${ADDRESS}ro` });
    expect(await takes(main)).toMatchObject({ number: 2, list: null });
  });

  it('the websites take turns', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await main.sites.create(actOf(ana), { id: 'two', settings: sampleSettings() });
    await main.websites.save(actOf(ana), { site: 'two', expected: 0, settings: sampleWebsite() });
    const sites: string[] = [];
    for (let at = NOW; at < NOW + 4; at += 1) {
      const round = await takes(main, at);
      sites.push(round.site);
      await main.rounds.leave(round, at);
    }
    expect(sites).toStrictEqual(['shop', 'two', 'shop', 'two']);
  });
}
