import { describe, expect, it } from 'vitest';
import { NO_USAGE } from '../../src/answer/model.ts';
import { must } from '../../src/shared/must.ts';
import { DAY, MINUTE } from '../../src/shared/time.ts';
import { NANO_PER_USD } from '../../src/shared/values.ts';
import type { SiteSettings } from '../../src/site/settings.ts';
import { withMailbox } from '../../testing/shop/mailbox.ts';
import { type Shop, SITE } from '../../testing/shop/shop.ts';
import { visit } from '../../testing/shop/visitor.ts';

async function setCaps(shop: Shop, caps: Partial<SiteSettings['caps']>): Promise<void> {
  const [site] = await shop.staff.sites.list();
  const { settings, decided } = must(site);
  await shop.staff.sites.save(SITE, decided, { ...settings, caps: { ...settings.caps, ...caps } });
}

const EMAIL = 'ana@example.test';

/** A model that costs so much answers a question. */
async function spend({ parts }: Shop, nanoUsd: number): Promise<void> {
  const { money } = parts.database;
  const caps = { month: 10 * NANO_PER_USD, day: 10 * NANO_PER_USD };
  const wanted = { site: SITE, amount: nanoUsd, caps, now: parts.clock.now(), by: null };
  const hold = must(await money.hold(wanted));
  await money.settle(hold, [{ model: 'demo', calls: 1, usage: NO_USAGE, nanoUsd }]);
}

describe('alerts about money', () => {
  it('tell everybody once when most of the budget is spent, and once when it is gone', async () => {
    const { shop, arrived, messages, look } = await withMailbox((await visit()).shop);
    const { money } = shop.parts.database;
    const now = shop.parts.clock.now();
    await setCaps(shop, { month: 10, day: 10, warnAt: 80 });
    const caps = { month: 10 * NANO_PER_USD, day: 10 * NANO_PER_USD };
    await spend(shop, 7_999_999_999);
    // What is only held may be given back.
    await money.hold({ site: SITE, amount: 1000, caps, now, by: null });
    expect(await look()).toBe(0);
    await spend(shop, 1);
    expect(await look()).toBe(2);
    expect(await look()).toBe(0);
    expect(arrived.toSorted()).toStrictEqual([
      `${EMAIL}: Test: Limita de cheltuieli pe lună este aproape atinsă`,
      'webhook: Test: Limita de cheltuieli pe lună este aproape atinsă',
    ]);
    expect(messages[0]?.text).toContain('80%');
    expect(messages[0]?.text).toContain(`\n\nhttps://panel.example.com/sites/${SITE}`);

    await money.hold({ site: SITE, amount: 3_000_000_000, caps, now, by: null });
    expect(await look()).toBe(4);
    const bodies = messages.slice(2).map(({ text }) => text);
    expect(bodies.filter((text) => text.includes('10 USD pe lună'))).toHaveLength(2);
    expect(bodies.filter((text) => text.includes('10 USD pe zi'))).toHaveLength(2);
  });

  it('come again for a higher cap, and for the next month', async () => {
    const { shop, look } = await withMailbox((await visit()).shop);
    const { database, clock } = shop.parts;
    async function refuse(month: number): Promise<void> {
      await setCaps(shop, { month });
      const caps = { month: month * NANO_PER_USD, day: 1e12 };
      const amount = 100 * NANO_PER_USD;
      await database.money.hold({ site: SITE, amount, caps, now: clock.now(), by: null });
    }
    await refuse(1);
    expect(await look()).toBe(2);
    await refuse(1);
    expect(await look()).toBe(0);
    await refuse(2);
    expect(await look()).toBe(2);
    clock.at += 31 * DAY;
    await refuse(2);
    expect(await look()).toBe(2);
    // Somebody raised it before anybody was told.
    await refuse(3);
    await setCaps(shop, { month: 4 });
    expect(await look()).toBe(0);
  });

  it('tell of a cap that was reached in the last minutes of a day', async () => {
    const { shop, messages, look } = await withMailbox((await visit()).shop);
    const { database, clock } = shop.parts;
    await setCaps(shop, { month: 10, day: 0 });
    clock.at = Date.UTC(2026, 0, 31, 23, 58);
    const caps = { month: 10 * NANO_PER_USD, day: 0 };
    await database.money.hold({ site: SITE, amount: 1, caps, now: clock.now(), by: null });
    clock.at += 4 * MINUTE;
    expect(await look()).toBe(2);
    expect(must(messages[0]).text).toContain('0 USD pe zi a fost atinsă pe 31 ianuarie 2026');
    const { newest } = await shop.staff.alerts.state();
    expect(newest).toMatchObject([{ kind: 'day cap', at: Date.UTC(2026, 1, 1) - 1 }]);
    // What happens in the first minutes of the new day is not overlooked either.
    await database.money.hold({ site: SITE, amount: 1, caps, now: clock.now(), by: null });
    expect(await look()).toBe(2);
  });

  it('tell of the budget of a month that has just ended, and of each month only once', async () => {
    const { shop, messages, look } = await withMailbox((await visit()).shop);
    const { clock } = shop.parts;
    await setCaps(shop, { month: 10, day: 10, warnAt: 80 });
    clock.at = Date.UTC(2026, 0, 17, 23, 58);
    expect(await look()).toBe(0);
    await spend(shop, 8 * NANO_PER_USD);
    clock.at = Date.UTC(2026, 0, 18, 0, 3);
    expect(await look()).toBe(2);
    expect(must(messages[0]).text).toContain('80% din limita pentru ianuarie 2026');
    expect(await shop.staff.alerts.state()).toMatchObject({ newest: [{ at: clock.at }] });
    await setCaps(shop, { month: 9, day: 10, warnAt: 80 });
    clock.at = Date.UTC(2026, 1, 1, 0, 3);
    expect(await look()).toBe(2);
    expect(must(messages[2]).text).toContain('80% din limita pentru ianuarie 2026');
  });

  it('say nothing about most of a budget when there is none, or when nothing was spent', async () => {
    const { shop, look } = await withMailbox((await visit()).shop);
    expect(await look()).toBe(0);
    await spend(shop, 1000);
    await setCaps(shop, { month: 0, day: 0 });
    expect(await look()).toBe(0);
  });
});
