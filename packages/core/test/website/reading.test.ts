import { describe, expect, it, vi } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY, HOUR, MINUTE, SECOND } from '../../src/shared/time.ts';
import { ADDRESS, pageOf, sampleWebsite } from '../../testing/index.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { MENU, manyPages, reading } from './given-reading.ts';

describe('reading a website', () => {
  it('begins with the start page, follows its links and gives visitors the texts', async () => {
    const { shop, reader, run } = await reading({
      [ADDRESS]: pageOf('acasă', MENU, 'https://other.example.com/', `${ADDRESS}#sus`),
      [MENU]: pageOf('pizza', ADDRESS, `${ADDRESS}contact`),
      [`${ADDRESS}contact`]: pageOf('telefon'),
    });
    await run();
    expect(reader.asked).toStrictEqual([
      { url: ADDRESS, isStart: true },
      { url: MENU, isStart: false },
      { url: `${ADDRESS}contact`, isStart: false },
    ]);
    expect(await shop.publicBodies()).toHaveLength(4);
    const website = await shop.staff.website.read(SITE);
    const now = shop.parts.clock.now();
    expect(website).toMatchObject({ beganAt: null, readAt: now, nextAt: now + DAY });
  });

  it('also reads what only the list of the website has', async () => {
    const { reader, run, states } = await reading({ [ADDRESS]: pageOf('acasă') });
    reader.listed = { pages: [MENU, 'https://other.example.com/a'], isWhole: true };
    reader.pages.set(MENU, pageOf('pizza'));
    await run();
    expect(await states()).toStrictEqual({ '/': 'read', '/meniu': 'read' });
  });

  it('takes the start page where it leads', async () => {
    const start = `${ADDRESS}ro`;
    const { reader, run, states } = await reading({
      [ADDRESS]: { state: 'moved', to: start },
      [start]: pageOf('acasă', MENU),
      [MENU]: { state: 'moved', to: `${ADDRESS}carta` },
      [`${ADDRESS}carta`]: pageOf('pizza'),
    });
    await run();
    expect(reader.asked.filter(({ isStart }) => isStart).map(({ url }) => url)).toStrictEqual([
      ADDRESS,
      start,
    ]);
    expect(await states()).toMatchObject({ '/': 'moved', '/meniu': 'moved', '/carta': 'read' });
  });

  it('goes on in the next run when there are many pages', async () => {
    const { shop, run, states } = await reading(manyPages(60));
    await run();
    expect(await shop.staff.website.read(SITE)).toMatchObject({
      beganAt: shop.parts.clock.now(),
      readAt: null,
    });
    const after = Object.values(await states());
    expect(after.filter((state) => state === 'read')).toHaveLength(35);
    shop.parts.clock.at += MINUTE;
    await run();
    expect(new Set(Object.values(await states()))).toStrictEqual(new Set(['read']));
    const website = await shop.staff.website.read(SITE);
    expect(website).toMatchObject({ beganAt: null, nextAt: shop.parts.clock.now() - MINUTE + DAY });
  });

  it('stops after a while on a slow website', async () => {
    const { shop, reader, run } = await reading(manyPages(60));
    reader.meanwhile = async () => {
      shop.parts.clock.at += 5 * SECOND;
    };
    await run();
    // Each of them takes 5 of the 90 seconds.
    expect(reader.asked).toHaveLength(19);
  });

  it('gives a page without a title its address, and cuts a long one', async () => {
    const { shop, run } = await reading({
      [ADDRESS]: { ...pageOf('unu', MENU), title: 'a'.repeat(300) },
      [MENU]: { ...pageOf('doi'), title: '' },
    });
    await run();
    const pages = await shop.staff.website.pages(SITE);
    expect(pages.map(({ title }) => title)).toStrictEqual([
      'a'.repeat(200),
      'shop.example.com/meniu',
    ]);
  });

  it('leaves a page out that is a whole book', async () => {
    const { run, states } = await reading({
      [ADDRESS]: pageOf('acasă', MENU),
      [MENU]: pageOf('a'.repeat(100_001)),
    });
    await run();
    expect(await states()).toStrictEqual({ '/': 'read', '/meniu': 'too large' });
  });

  it('keeps the texts when the website is away, and tries again after an hour', async () => {
    const { shop, reader, run } = await reading({ [ADDRESS]: pageOf('acasă') });
    const { clock } = shop.parts;
    await run();
    reader.pages.set(ADDRESS, { state: 'failed' });
    clock.at += DAY;
    await run();
    expect(await shop.publicBodies()).toContain('acasă');
    expect(await shop.staff.website.read(SITE)).toMatchObject({
      failingSince: clock.now(),
      nextAt: clock.now() + HOUR,
    });
    expect(await shop.staff.website.pages(SITE)).toMatchObject([
      { state: 'failed', title: 'Despre acasă' },
    ]);
    reader.pages.set(ADDRESS, pageOf('din nou'));
    clock.at += HOUR;
    await run();
    expect(await shop.publicBodies()).toContain('din nou');
  });

  it('follows the links of the start page also when staff do not want its text', async () => {
    const { shop, run, states } = await reading({
      [ADDRESS]: pageOf('acasă', MENU),
      [MENU]: pageOf('pizza'),
    });
    await shop.staff.website.save(SITE, 1, sampleWebsite({ leaveOut: ['/'] }));
    await run();
    expect(await states()).toStrictEqual({ '/': 'left out', '/meniu': 'read' });
    expect(await shop.publicBodies()).not.toContain('acasă');
  });

  it('stops when staff change the settings, and goes on with the new ones', async () => {
    const { shop, reader, run, states } = await reading(manyPages(5));
    const { staff } = shop;
    vi.spyOn(reader, 'meanwhile').mockImplementationOnce(async () => {
      await staff.website.save(SITE, 1, sampleWebsite({ leaveOut: ['/p*'] }));
    });
    await run();
    expect(await states()).toStrictEqual({ '/': 'waiting' });
    // Nothing was read, so nobody says that all is well.
    expect(await shop.office.chores.late()).toContain('read websites');
    await run();
    expect(await states()).toMatchObject({ '/': 'read', '/p0': 'left out' });
  });

  it('fails as a chore when the database does, and is taken over later', async () => {
    const { shop, run, states } = await reading({ [ADDRESS]: pageOf('acasă', MENU) });
    const { rounds } = shop.parts.database;
    vi.spyOn(rounds, 'save').mockRejectedValueOnce(new Error('offline'));
    await expect(run()).rejects.toThrow('offline');
    // It is not known how the other run ends, so nobody says that all is well.
    await run();
    expect(await shop.office.chores.late()).toContain('read websites');
    shop.parts.clock.at += 5 * MINUTE;
    await run();
    expect(await shop.office.chores.late()).not.toContain('read websites');
    expect(await states()).toStrictEqual({ '/': 'read', '/meniu': 'missing' });
  });

  it('gives up an old text after 30 days', async () => {
    const { shop, reader, run } = await reading({ [ADDRESS]: pageOf('acasă') });
    await run();
    reader.pages.set(ADDRESS, { state: 'failed' });
    shop.parts.clock.at += 30 * DAY;
    expect(await shop.publicBodies()).not.toContain('acasă');
    await shop.office.chores.run('delete what is old');
    await run();
    expect(await shop.staff.website.pages(SITE)).toMatchObject([{ state: 'failed', title: null }]);
  });

  it('keeps the pages of an earlier address until something of the new one was read', async () => {
    const { shop, reader, run, runAll } = await reading({ [ADDRESS]: pageOf('vechi') });
    await run();
    const address = 'https://new.example.com/';
    await shop.staff.website.save(SITE, 1, sampleWebsite({ address }));
    await runAll();
    expect(await shop.publicBodies()).toContain('vechi');
    reader.pages.set(address, pageOf('nou'));
    reader.listed = { pages: [], isWhole: false };
    shop.parts.clock.at += HOUR;
    await runAll();
    expect(await shop.publicBodies()).toContain('nou');
    expect(await shop.publicBodies()).not.toContain('vechi');
  });

  it('is not away when staff left out all that it has', async () => {
    const { shop, run } = await reading({ [ADDRESS]: pageOf('acasă') });
    await shop.staff.website.save(SITE, 1, sampleWebsite({ leaveOut: ['/'] }));
    await run();
    expect(await shop.staff.website.read(SITE)).toMatchObject({
      failingSince: null,
      isUsed: false,
    });
  });

  it('says how many pages it has left out because there are too many', async () => {
    const { shop, runAll } = await reading(manyPages(520));
    await runAll();
    const website = await shop.staff.website.read(SITE);
    expect(website).toMatchObject({ skipped: 21, isAtWork: false });
  });

  it('shows staff a page as the assistant reads it', async () => {
    const { shop, run } = await reading({ [ADDRESS]: pageOf('acasă') });
    await run();
    const viewer = await shop.staffAs('viewer');
    const pages = await viewer.website.pages(SITE);
    expect(await viewer.website.page(must(pages[0]).id)).toMatchObject({ body: 'acasă' });
    await expect(viewer.website.page('nothing')).rejects.toThrow('not found');
    await expect(viewer.website.read('nothing')).rejects.toThrow('not found');
    await expect(viewer.website.readNow(SITE, 1)).rejects.toThrow('not allowed');
    await expect(viewer.website.save(SITE, 1, null)).rejects.toThrow('not allowed');
  });
});
