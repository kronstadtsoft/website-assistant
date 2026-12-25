import { describe, expect, it, vi } from 'vitest';
import { createVault } from '../../src/backup/vault.ts';
import { LEASE } from '../../src/shared/lease.ts';
import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import { backUp, restoreInto } from '../../testing/shop/backups.ts';
import { type Shop, SITE } from '../../testing/shop/shop.ts';
import { HOURS, visit, WHEN } from '../../testing/shop/visitor.ts';

/** Asks for a restore and returns what it is known by. */
async function restoreOf({ staff }: Shop, name: string): Promise<string> {
  await staff.backups.restore(name);
  const { restoring } = await staff.backups.state();
  return must(restoring).id;
}

/** What the shop may spend in a day. */
const DAY_CAP = 1_000_000_000;

describe('a restore', () => {
  it('gives everything back, and visitors get it again when a person says so', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const name = await backUp(visitor.shop);
    const next = await visitor.shop.reopen();
    await restoreInto(next, name);
    const { sites, texts, conversations, backups } = next.staff;
    expect(await backups.state()).toMatchObject({ restoring: null });
    expect(await next.publicBodies()).toStrictEqual([]);
    const { entries } = await conversations.list({ site: SITE });
    expect(entries).toMatchObject([{ question: WHEN, answer: HOURS }]);
    const [site] = await sites.list();
    await sites.use(SITE, must(site).decided, must(site).before);
    const [text] = await texts.list(SITE);
    await texts.publish(must(text).id, must(text).decided, must(text).before);
    expect(await next.publicBodies()).toHaveLength(1);
  });

  it('counts the daily cap as spent for each day since the backup, because nobody knows what was', async () => {
    const visitor = await visit();
    const { shop } = visitor;
    const name = await backUp(shop);
    shop.parts.clock.at += 2 * DAY;
    const next = await shop.reopen();
    await restoreInto(next, name);
    const { spent } = await next.staff.sites.usage(SITE, null);
    expect(spent).toBe(3 * DAY_CAP);
  });

  it('counts only days of the month in which it ends', async () => {
    const { shop } = await visit();
    const next = await shop.reopen();
    const name = await backUp(shop);
    const { clock, files } = shop.parts;
    const { read } = files.backups;
    await next.staff.backups.restore(name);
    vi.spyOn(files.backups, 'read').mockImplementationOnce(async (file) => {
      const now = new Date(clock.at);
      clock.at = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 2);
      return read(file);
    });
    await next.office.backups.work();
    await next.office.backups.work();
    expect(await next.staff.backups.state()).toMatchObject({ restoring: null });
    const { spent } = await next.staff.sites.usage(SITE, null);
    expect(spent).toBe(2 * DAY_CAP);
  });

  it('counts no more than the monthly cap', async () => {
    const { shop } = await visit();
    const name = await backUp(shop);
    shop.parts.clock.at += 8 * DAY;
    const next = await shop.reopen();
    await restoreInto(next, name);
    const { spent } = await next.staff.sites.usage(SITE, null);
    expect(spent).toBe(5 * DAY_CAP);
  });

  it('counts what the backup knows of the month too', async () => {
    const visitor = await visit();
    const { shop } = visitor;
    const { money } = shop.parts.database;
    for (let day = 0; day < 3; day += 1) {
      const caps = { day: DAY_CAP, month: 5 * DAY_CAP };
      await money.hold({
        site: SITE,
        now: shop.parts.clock.at,
        amount: DAY_CAP / 2,
        caps,
        by: null,
      });
      shop.parts.clock.at += DAY;
    }
    const name = await backUp(shop);
    shop.parts.clock.at += 8 * DAY;
    const next = await shop.reopen();
    await restoreInto(next, name);
    const { spent } = await next.staff.sites.usage(SITE, null);
    expect(spent).toBe(5 * DAY_CAP);
  });

  it('leaves nothing of the day of the backup, when that is still today', async () => {
    const { shop } = await visit();
    const { money } = shop.parts.database;
    const caps = { day: DAY_CAP, month: 5 * DAY_CAP };
    for (const amount of [DAY_CAP, DAY_CAP, DAY_CAP, DAY_CAP, DAY_CAP / 2]) {
      shop.parts.clock.at += DAY;
      await money.hold({ site: SITE, now: shop.parts.clock.at, amount, caps, by: null });
    }
    const name = await backUp(shop);
    const next = await shop.reopen();
    await restoreInto(next, name);
    const { spent } = await next.staff.sites.usage(SITE, null);
    expect(spent).toBe(5 * DAY_CAP);
  });

  it('takes from the month only what it adds to a day', async () => {
    const { shop } = await visit();
    const { money } = shop.parts.database;
    const caps = { day: DAY_CAP, month: 5 * DAY_CAP };
    for (const amount of [DAY_CAP, DAY_CAP, DAY_CAP, DAY_CAP / 2]) {
      shop.parts.clock.at += DAY;
      await money.hold({ site: SITE, now: shop.parts.clock.at, amount, caps, by: null });
    }
    const name = await backUp(shop);
    shop.parts.clock.at += DAY;
    const next = await shop.reopen();
    await restoreInto(next, name);
    const { spent } = await next.staff.sites.usage(SITE, null);
    expect(spent).toBe(5 * DAY_CAP);
  });

  it('does not bring back a chat that was deleted after the backup', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { shop, chat, caller } = visitor;
    const name = await backUp(shop);
    await chat.forget(caller);
    const next = await shop.reopen();
    await restoreInto(next, name);
    expect(await next.staff.conversations.list({ site: SITE })).toMatchObject({ entries: [] });
  });

  it('goes on after a run that was interrupted, once that one can be over', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { shop } = visitor;
    const name = await backUp(shop);
    const next = await shop.reopen();
    await next.staff.backups.restore(name);
    const files = shop.parts.files.backups;
    const { read } = files;
    vi.spyOn(files, 'read')
      .mockImplementationOnce(read)
      .mockImplementationOnce(read)
      .mockRejectedValueOnce(new Error('offline'));
    await expect(next.office.backups.work()).rejects.toThrow('offline');
    expect(await next.staff.sites.list()).toHaveLength(1);
    expect(await next.office.backups.work()).toBe('busy');
    shop.parts.clock.at += LEASE;
    expect(await next.office.backups.work()).toBeGreaterThan(0);
    expect(await next.staff.backups.state()).toMatchObject({ restoring: null });
    const { entries } = await next.staff.conversations.list({ site: SITE });
    expect(entries).toMatchObject([{ question: WHEN, answer: HOURS }]);
  });

  it('can be given up before a run and during one, and nothing of it stays', async () => {
    const { shop } = await visit();
    const name = await backUp(shop);
    const next = await shop.reopen();
    const { backups, sites, people } = next.staff;
    const first = await restoreOf(next, name);
    expect(await backups.state()).toMatchObject({ restoring: { loaded: 0 } });
    await backups.giveUp(first);
    expect(await next.office.backups.work()).toBe(0);
    expect(await backups.state()).toMatchObject({ restoring: null });

    const second = await restoreOf(next, name);
    await expect(backups.giveUp(first)).rejects.toThrow('not found');
    const files = shop.parts.files.backups;
    const { read } = files;
    vi.spyOn(files, 'read').mockImplementationOnce(async (piece) => {
      await backups.giveUp(second);
      return read(piece);
    });
    expect(await next.office.backups.work()).toBe('busy');
    expect(await sites.list()).toStrictEqual([]);
    expect(await people.list()).toHaveLength(1);
  });

  it('is refused for a backup that is not there, or that a newer version made', async () => {
    const { shop } = await visit();
    const next = await shop.reopen();
    await expect(next.staff.backups.restore('none')).rejects.toThrow('not found');
    const { files, backupKey, database } = shop.parts;
    const contents = { format: database.backup.format + 1, parts: [] };
    await createVault(files.backups, backupKey).complete('2030', contents);
    await expect(next.staff.backups.restore('2030')).rejects.toThrow('not valid: name');
  });
});
