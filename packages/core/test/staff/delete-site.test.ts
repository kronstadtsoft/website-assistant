import { describe, expect, it, vi } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { everythingIn, sampleSettings } from '../../testing/index.ts';
import { backUp, restoreInto } from '../../testing/shop/backups.ts';
import { type Shop, SITE } from '../../testing/shop/shop.ts';
import { type Visitor, visit, WHEN } from '../../testing/shop/visitor.ts';

/** A visitor of a shop who has asked something. */
async function givenChat(): Promise<Visitor> {
  const visitor = await visit();
  await visitor.ask(WHEN);
  return visitor;
}

/** The names of the sites that a restore of this backup brings back. */
async function restoredFrom(shop: Shop, backup: string): Promise<string[]> {
  const next = await shop.reopen();
  await restoreInto(next, backup);
  const sites = await next.staff.sites.list();
  return sites.map(({ settings }) => settings.name);
}

describe('deleting a site', () => {
  it('takes everything along, and no restore brings it back', async () => {
    const { shop, chat, caller } = await givenChat();
    const backup = await backUp(shop);
    const { parts, staff, deletions } = shop;
    parts.clock.at += 1;
    await staff.sites.remove(SITE, 0);
    expect(await staff.sites.list()).toStrictEqual([]);
    expect(await chat.site(SITE)).toBeNull();
    expect(await chat.history(caller)).toBeNull();
    expect(JSON.stringify(await everythingIn(parts.database))).not.toContain(WHEN);
    const { sites } = await deletions.all();
    expect(sites).toStrictEqual(new Set([SITE]));
    expect(await restoredFrom(shop, backup)).toStrictEqual([]);
  });

  it('leaves its name to nobody, also after the database is lost', async () => {
    const { shop } = await givenChat();
    await shop.staff.sites.remove(SITE, 0);
    const next = await shop.reopen();
    for (const { sites } of [shop.staff, next.staff]) {
      await expect(sites.create(SITE, sampleSettings())).rejects.toThrow('taken');
      await sites.create(`${SITE}-2`, sampleSettings({ name: 'Nou' }));
    }
    expect(await restoredFrom(shop, await backUp(shop))).toStrictEqual(['Nou']);
  });

  it('is done also when the rest cannot follow at once, and then the timer goes on', async () => {
    const { shop } = await givenChat();
    const { parts, staff, deletions, office } = shop;
    const write = vi.spyOn(parts.files.deleted, 'write');
    write.mockRejectedValueOnce(new Error('offline'));
    await staff.sites.remove(SITE, 0);
    expect(await staff.sites.list()).toStrictEqual([]);
    expect(await parts.database.sites.deleted()).toHaveLength(1);
    await office.chores.run('delete what is old');
    expect(await parts.database.sites.deleted()).toStrictEqual([]);
    expect(await deletions.all()).toMatchObject({ sites: new Set([SITE]) });
    expect(JSON.stringify(await everythingIn(parts.database))).not.toContain(WHEN);
  });

  it('is not noted when it was refused, so that no restore leaves the site out', async () => {
    const { shop } = await givenChat();
    const { staff, deletions } = shop;
    await staff.sites.save(SITE, 0, sampleSettings());
    await expect(staff.sites.remove(SITE, 0)).rejects.toThrow('changed');
    const { sites } = await deletions.all();
    expect(sites).toStrictEqual(new Set());
    const [site] = await staff.sites.list();
    expect(must(site).id).toBe(SITE);
  });
});
