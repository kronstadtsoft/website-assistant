import { expect, it } from 'vitest';

import { sampleSettings } from '../samples.ts';
import { deletedSiteTests } from './deleted-sites.ts';
import { actOf, type Current, givenOwner, givenSite, SITE } from './given.ts';
import { lookFileTests } from './look-files.ts';

function siteTests(current: Current): void {
  it('a new site is on at once, and its name is taken', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const settings = sampleSettings();
    expect(await main.sites.current(SITE)).toStrictEqual({ id: SITE, settings });
    const again = main.sites.create(actOf(owner), { id: SITE, settings });
    await expect(again).rejects.toThrow('taken');
  });

  it('new settings count at once, and only for whoever saw the last change', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const settings = sampleSettings({ name: 'Nou' });
    await main.sites.save(actOf(owner), { id: SITE, expected: 0, settings });
    expect(await main.sites.current(SITE)).toStrictEqual({ id: SITE, settings });
    expect(await main.sites.list()).toMatchObject([{ version: 2, latest: 2, decided: 1 }]);
    const late = main.sites.save(actOf(owner), { id: SITE, expected: 0, settings });
    await expect(late).rejects.toThrow('changed');
    // Somebody who chose an older version must not see it replaced by whoever did not know of that.
    await main.sites.use(actOf(owner), { id: SITE, version: 1, expected: 1 });
    const unaware = main.sites.save(actOf(owner), { id: SITE, expected: 1, settings });
    await expect(unaware).rejects.toThrow('changed');
    const nowhere = main.sites.save(actOf(owner), { id: 'none', expected: 1, settings });
    await expect(nowhere).rejects.toThrow('not found');
  });

  it('a site that is off stays off when its settings are saved', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    expect(await main.sites.current(SITE)).toBeNull();
    await main.sites.save(actOf(owner), { id: SITE, expected: 1, settings: sampleSettings() });
    expect(await main.sites.current(SITE)).toBeNull();
    expect(await main.sites.list()).toMatchObject([{ version: null, latest: 2, decided: 2 }]);
    await main.sites.use(actOf(owner), { id: SITE, version: 1, expected: 2 });
    expect(await main.sites.list()).toMatchObject([{ version: 1 }]);
  });

  it('a decision counts only for whoever saw the last one, and for a version that exists', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    const late = main.sites.use(actOf(owner), { id: SITE, version: 1, expected: 0 });
    await expect(late).rejects.toThrow('changed');
    for (const version of [0, 2, Number.MAX_SAFE_INTEGER]) {
      const wrong = main.sites.use(actOf(owner), { id: SITE, version, expected: 1 });
      await expect(wrong).rejects.toThrow('not found');
    }
    expect(await main.sites.current(SITE)).toBeNull();
  });

  it('workspaces do not see each other', async () => {
    const { main, other } = current();
    await givenSite(main);
    expect(await other.sites.current(SITE)).toBeNull();
    expect(await other.sites.list()).toStrictEqual([]);
    const settings = sampleSettings();
    await other.sites.create(actOf(await givenOwner(other)), { id: SITE, settings });
    expect(await other.sites.list()).toHaveLength(1);
  });
}

export const SITES = {
  sites: siteTests,
  'deleting a site': deletedSiteTests,
  'the files of the looks': lookFileTests,
};
