import { expect, it } from 'vitest';
import type { Use } from '../../src/money/usage.ts';
import { must } from '../../src/shared/must.ts';
import { DAY, dayOf } from '../../src/shared/time.ts';
import { sampleSettings } from '../samples.ts';
import {
  actOf,
  type Current,
  costOf,
  givenOwner,
  givenPerson,
  givenSite,
  JOB,
  NOW,
  SITE,
  spentIn,
} from './given.ts';

const CAPS = { month: 100, day: 40 };

export function moneyTests(current: Current): void {
  it('never holds more than the caps allow, also for many callers at once', async () => {
    const { main } = current();
    await givenSite(main);
    const holds = await Promise.all(
      Array.from({ length: 60 }, async () =>
        main.money.hold({ site: SITE, amount: 7, caps: CAPS, now: NOW, by: null }),
      ),
    );
    expect(holds.filter((hold) => hold !== null)).toHaveLength(5);
    expect(await spentIn(main)).toBe(35);
    expect(
      await main.money.hold({ site: SITE, amount: 5, caps: CAPS, now: NOW, by: null }),
    ).toStrictEqual({
      site: SITE,
      day: '2026-01-31',
      amount: 5,
    });
  });

  it('gives back what was not needed, on the day when it was held', async () => {
    const { main } = current();
    await givenSite(main);
    const hold = must(
      await main.money.hold({ site: SITE, amount: 40, caps: CAPS, now: NOW, by: null }),
    );
    const tomorrow = NOW + 2 * 60_000;
    await main.money.hold({ site: SITE, amount: 3, caps: CAPS, now: tomorrow, by: null });
    await main.money.settle(hold, [costOf('small', 5), costOf('large', 7)]);
    expect(await spentIn(main)).toBe(12);
    expect(await spentIn(main, tomorrow)).toBe(3);
  });

  it('counts the days of a month together', async () => {
    const { main } = current();
    await givenSite(main);
    const days = [3, 2, 1, 0].map((before) => NOW - before * DAY);
    const holds = [];
    for (const day of days) {
      holds.push(await main.money.hold({ site: SITE, amount: 30, caps: CAPS, now: day, by: null }));
    }
    const held = { amount: 30 };
    expect(holds).toMatchObject([held, held, held, null]);
    expect(
      await main.money.hold({ site: SITE, amount: 10, caps: CAPS, now: NOW, by: null }),
    ).not.toBeNull();
    expect(await spentIn(main)).toBe(100);
  });

  it('counts them also when an answer of the day before comes later', async () => {
    const { main } = current();
    await givenSite(main);
    const caps = { month: 100, day: 100 };
    expect(
      await main.money.hold({ site: SITE, amount: 70, caps, now: NOW, by: null }),
    ).not.toBeNull();
    expect(
      await main.money.hold({ site: SITE, amount: 70, caps, now: NOW - DAY, by: null }),
    ).toBeNull();
    expect(await spentIn(main, NOW - DAY)).toBe(70);
  });

  it('knows which cap turned a question away, for the rest of its day or month', async () => {
    const { main } = current();
    await givenSite(main);
    async function refusedAt(at: number): Promise<Use['refusedAt']> {
      return (await main.usage.inMonth(SITE, dayOf(at))).refusedAt;
    }
    const yesterday = NOW - DAY;
    await main.money.hold({ site: SITE, amount: 40, caps: CAPS, now: yesterday, by: null });
    expect(await refusedAt(yesterday)).toStrictEqual({ month: null, day: null });
    await main.money.hold({ site: SITE, amount: 1, caps: CAPS, now: yesterday, by: null });
    expect(await refusedAt(yesterday)).toStrictEqual({ month: null, day: 40 });
    expect(await refusedAt(NOW)).toStrictEqual({ month: null, day: null });
    await main.money.hold({
      site: SITE,
      amount: 61,
      caps: { month: 100, day: 90 },
      now: NOW,
      by: null,
    });
    expect(await refusedAt(NOW)).toStrictEqual({ month: 100, day: null });
    await main.money.hold({
      site: SITE,
      amount: 200,
      caps: { month: 110, day: 90 },
      now: NOW,
      by: null,
    });
    expect(await refusedAt(NOW)).toStrictEqual({ month: 110, day: 90 });
    await main.money.hold({
      site: SITE,
      amount: 200,
      caps: { month: 50, day: 20 },
      now: NOW,
      by: null,
    });
    expect(await refusedAt(NOW)).toStrictEqual({ month: 110, day: 90 });
    expect(await refusedAt(NOW + DAY)).toStrictEqual({ month: null, day: null });
  });

  it('is not there for a colleague who has lost their access, or while a backup is restored', async () => {
    const { main, other } = current();
    const owner = await givenSite(main);
    const dan = await givenPerson(main, owner, { id: 'dan', role: 'editor' });
    const wanted = { site: SITE, amount: 5, caps: CAPS, now: NOW };
    expect(await main.money.hold({ ...wanted, by: dan })).not.toBeNull();
    const elsewhere = main.money.hold({ ...wanted, site: 'none', by: dan });
    await expect(elsewhere).rejects.toThrow('not found');
    await main.people.changeRole(actOf(owner), {
      id: 'dan',
      expected: dan.access,
      role: 'viewer',
    });
    await expect(main.money.hold({ ...wanted, by: dan })).rejects.toThrow('not allowed');
    expect(await main.money.hold({ ...wanted, by: owner })).not.toBeNull();
    const eva = await givenOwner(other, 'eva');
    await other.backup.beginRestore(actOf(eva), JOB);
    await expect(other.money.hold({ ...wanted, by: eva })).rejects.toThrow('restoring');
    expect(await spentIn(main)).toBe(10);
  });

  it('is counted apart for each site and workspace', async () => {
    const { main, other } = current();
    const owner = await givenSite(main);
    await main.sites.create(actOf(owner), { id: 'blog', settings: sampleSettings() });
    await main.money.hold({ site: SITE, amount: 40, caps: CAPS, now: NOW, by: null });
    expect(
      await main.money.hold({ site: 'blog', amount: 40, caps: CAPS, now: NOW, by: null }),
    ).not.toBeNull();
    expect(await spentIn(other)).toBe(0);
  });
}
