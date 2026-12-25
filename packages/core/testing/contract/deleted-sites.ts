import { expect, it } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { dayOf } from '../../src/shared/time.ts';
import type { SiteStore } from '../../src/site/site-store.ts';
import { everythingIn } from '../everything.ts';
import { sampleSettings } from '../samples.ts';
import { givenEverything } from './changes.ts';
import {
  actOf,
  type Current,
  conversationOf,
  costOf,
  FIRST,
  finishOf,
  givenSite,
  JOB,
  NOW,
  SITE,
  turnOf,
  visitorOf,
} from './given.ts';

const settings = sampleSettings();

/** Returns after how many steps nothing was left. */
async function clears(sites: SiteStore): Promise<number> {
  let steps = 1;
  while (!(await sites.clear(SITE))) {
    steps += 1;
  }
  return steps;
}

export function deletedSiteTests(current: Current): void {
  it('nobody finds anything of it any more, from the first moment', async () => {
    const { main } = current();
    const ana = await givenEverything(main);
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    expect(await main.sites.current(SITE)).toBeNull();
    expect(await main.sites.list()).toStrictEqual([]);
    expect(await main.texts.list(SITE)).toStrictEqual([]);
    expect(await main.texts.read('a', 1)).toBeNull();
    expect(await main.websites.read(SITE, NOW)).toBeNull();
    expect(await main.chats.read('c', NOW)).toBeNull();
    expect(await main.chats.ofVisitor(visitorOf('c'), NOW)).toBeNull();
    expect(await main.chats.list({ site: SITE }, FIRST)).toMatchObject({ entries: [] });
    expect(await main.chats.begin(visitorOf('c'), turnOf('late'))).toStrictEqual({
      state: 'closed',
    });
    for (const filter of [{ site: SITE }, { site: SITE, conversation: 'c' }]) {
      await expect(main.chats.export(actOf(ana), filter, FIRST)).rejects.toThrow('not found');
    }
    const { entries } = await main.audit.list(null, 100);
    const noted = entries.filter(({ action }) => action === 'site.deleted');
    expect(noted).toMatchObject([{ person: { id: ana.id }, target: { id: SITE, name: SITE } }]);
  });

  it('only for whoever saw how it is now', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    await main.sites.save(actOf(ana), { id: SITE, expected: 0, settings });
    const late = main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    await expect(late).rejects.toThrow('changed');
    const nowhere = main.sites.remove(actOf(ana), { id: 'none', expected: 0 });
    await expect(nowhere).rejects.toThrow('not found');
    expect(await main.sites.deleted()).toStrictEqual([]);
    expect(await main.sites.current(SITE)).not.toBeNull();
  });

  it('nothing is left of it in the end but what staff did, and its name cannot come back before', async () => {
    const { main } = current();
    const ana = await givenEverything(main);
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    const early = main.sites.create(actOf(ana), { id: SITE, settings });
    await expect(early).rejects.toThrow('taken');
    expect(await main.sites.deleted()).toStrictEqual([SITE]);
    expect(await clears(main.sites)).toBe(1);
    expect(await main.sites.deleted()).toStrictEqual([]);
    const left = (await everythingIn(main)).filter(({ table }) => table !== 'audit');
    expect(JSON.stringify(left)).not.toContain(`"${SITE}"`);
  });

  it('no restore begins before that', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    await expect(main.backup.beginRestore(actOf(ana), JOB)).rejects.toThrow('taken');
    await clears(main.sites);
    await main.backup.beginRestore(actOf(ana), JOB);
  });

  it('nobody counts what an answer on its way has cost, or holds money for another one', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    const caps = { day: 9, month: 9 };
    const wanted = { site: SITE, amount: 5, caps, now: NOW, by: null };
    const hold = must(await main.money.hold(wanted));
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    await main.money.settle(hold, [costOf('small', 5)]);
    expect(await main.money.hold(wanted)).toBeNull();
    const nothing = { since: null, spent: 0, days: [], models: [] };
    expect(await main.usage.inMonth(SITE, hold.day)).toMatchObject(nothing);
  });

  it('its conversations go in steps, and an answer on its way harms nothing', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    const names = Array.from({ length: 501 }, (_, number) => `c${number}`);
    for (const name of names) {
      await main.chats.open(conversationOf(name), `hash-${name}`);
    }
    const last = visitorOf(must(names.at(-1)));
    await main.chats.begin(last, turnOf('t'));
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    await main.chats.finish({ ...finishOf('t', 'Acum.'), conversation: 'c500' });
    expect(await main.usage.inMonth(SITE, dayOf(NOW))).toMatchObject({ days: [] });
    expect(await clears(main.sites)).toBe(2);
    expect(await main.chats.idOf(last)).toBeNull();
  });

  it('the other workspace keeps its site with this name', async () => {
    const { main, other } = current();
    const ana = await givenEverything(main);
    await givenEverything(other);
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    await clears(main.sites);
    expect(await other.sites.list()).toMatchObject([{ id: SITE }]);
    expect(await other.chats.read('c', NOW)).not.toBeNull();
  });
}
