import { expect, it } from 'vitest';
import { Look } from '../../src/look/look.ts';
import { sampleFont, samplePicture } from '../look-files.ts';
import { sampleSettings } from '../samples.ts';
import { actOf, type Current, givenOwner, givenSite, NOW, SITE } from './given.ts';
import { restored } from './given-backup.ts';

const PICTURE = { id: 'a'.repeat(64), data: samplePicture() };
const FONT = { id: 'b'.repeat(64), data: sampleFont() };
const WITH_PICTURE = sampleSettings({ look: Look.parse({ logo: PICTURE.id }) });

export function lookFileTests(current: Current): void {
  it('are kept as they are, each once, and only in their workspace', async () => {
    const { main, other } = current();
    const owner = await givenOwner(main);
    await main.lookFiles.keep(actOf(owner), [PICTURE, FONT]);
    await main.lookFiles.keep(actOf(owner), [PICTURE]);
    expect(await main.lookFiles.get(PICTURE.id)).toStrictEqual(PICTURE);
    expect(await main.lookFiles.get(FONT.id)).toStrictEqual(FONT);
    expect(await other.lookFiles.get(PICTURE.id)).toBeNull();
  });

  it('must be there when a look that uses them is saved', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const change = { id: SITE, expected: 0, settings: WITH_PICTURE };
    await expect(main.sites.save(actOf(owner), change)).rejects.toThrow('not found');
    const created = main.sites.create(actOf(owner), { id: 'new', settings: WITH_PICTURE });
    await expect(created).rejects.toThrow('not found');
    await main.lookFiles.keep(actOf(owner), [PICTURE]);
    await main.sites.save(actOf(owner), change);
    expect(await main.sites.current(SITE)).toStrictEqual({ id: SITE, settings: WITH_PICTURE });
  });

  it('go when they are old and no version of a site uses them', async () => {
    const { main, other } = current();
    const owner = await givenSite(main);
    await main.lookFiles.keep(actOf(owner), [PICTURE, FONT]);
    await main.sites.save(actOf(owner), { id: SITE, expected: 0, settings: WITH_PICTURE });
    await main.sites.save(actOf(owner), { id: SITE, expected: 1, settings: sampleSettings() });
    expect(await main.lookFiles.expire(NOW)).toBe(0);
    expect(await other.lookFiles.expire(NOW + 1)).toBe(0);
    // Whoever chose it again has another day.
    await main.lookFiles.keep(actOf(owner, NOW + 1), [FONT]);
    expect(await main.lookFiles.expire(NOW + 1)).toBe(0);
    expect(await main.lookFiles.expire(NOW + 2)).toBe(1);
    expect(await main.lookFiles.get(FONT.id)).toBeNull();
    expect(await main.lookFiles.get(PICTURE.id)).toStrictEqual(PICTURE);
    await main.sites.remove(actOf(owner), { id: SITE, expected: 2 });
    expect(await main.lookFiles.expire(NOW + 2)).toBe(1);
  });

  it('come back with a backup, also when there are many', async () => {
    const { main, other } = current();
    const owner = await givenSite(main);
    const many = Array.from({ length: 12 }, (_file, index) => ({
      id: index.toString(16).repeat(64),
      data: samplePicture({ more: String(index) }),
    }));
    await main.lookFiles.keep(actOf(owner), many);
    await restored(main, other);
    const back = await Promise.all(many.map(async ({ id }) => other.lookFiles.get(id)));
    expect(back).toStrictEqual(many);
  });
}
