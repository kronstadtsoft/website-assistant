import { expect, it } from 'vitest';
import type { Database } from '../../src/database.ts';
import { must } from '../../src/shared/must.ts';
import { sampleDraft, sampleSettings } from '../samples.ts';
import {
  actOf,
  type Current,
  givenOwner,
  givenSite,
  givenText,
  JOB,
  NOW,
  publicTexts,
  SITE,
} from './given.ts';

async function publicBodies(...where: Parameters<typeof publicTexts>): Promise<string[]> {
  const published = await publicTexts(...where);
  return published.map(({ body }) => body);
}

/** What happened to something, the newest first, with the name that the log has for it. */
async function namesInLog({ audit }: Database, id: string): Promise<string[][]> {
  const { entries } = await audit.list(null, 20);
  return entries.flatMap(({ action, target }) =>
    target?.id === id ? [[action, target.name]] : [],
  );
}

export function textTests(current: Current): void {
  it('visitors get the revision that was published, not a newer draft', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a', body: 'unu', isDraft: true });
    expect(await publicBodies(main)).toStrictEqual([]);
    await main.texts.publish(actOf(owner), { id: 'a', revision: 1, expected: 0 });
    await main.texts.save(actOf(owner), { id: 'a', expected: 1, draft: sampleDraft('doi') });
    expect(await publicBodies(main)).toStrictEqual(['unu']);
    await main.texts.publish(actOf(owner), { id: 'a', revision: 2, expected: 1 });
    expect(await publicBodies(main)).toStrictEqual(['doi']);
    await main.texts.publish(actOf(owner), { id: 'a', revision: null, expected: 2 });
    expect(await publicBodies(main)).toStrictEqual([]);
  });

  it('visitors get a text word for word when its public revision says so', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a', isExact: true });
    const draft = sampleDraft('doi');
    await main.texts.save(actOf(owner), { id: 'a', expected: 1, draft });
    expect(await publicTexts(main)).toMatchObject([{ textId: 'a', isExact: true }]);
    const { revisions } = must(await main.texts.read('a', 9));
    expect(revisions.map(({ isExact }) => isExact)).toStrictEqual([false, true]);
  });

  it('the log says what visitors got or lost, by the name that it had for them', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const draft = { ...sampleDraft('unu'), title: 'Program' };
    await main.texts.create(actOf(owner), { id: 'a', site: SITE, draft });
    await main.texts.publish(actOf(owner), { id: 'a', revision: 1, expected: 0 });
    const next = { ...draft, title: 'Sărbători' };
    await main.texts.save(actOf(owner), { id: 'a', expected: 1, draft: next });
    await main.texts.publish(actOf(owner), { id: 'a', revision: null, expected: 1 });
    await main.texts.publish(actOf(owner), { id: 'a', revision: 1, expected: 2 });
    await main.texts.publish(actOf(owner), { id: 'a', revision: 2, expected: 3 });
    expect(await namesInLog(main, 'a')).toStrictEqual([
      ['text.published', 'Sărbători'],
      ['text.published', 'Program'],
      ['text.withdrawn', 'Program'],
      ['text.saved', 'Sărbători'],
      ['text.published', 'Program'],
      ['text.created', 'Program'],
    ]);
  });

  it('a draft is saved only for whoever saw the newest one', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    const draft = sampleDraft('doi');
    await main.texts.save(actOf(owner), { id: 'a', expected: 1, draft });
    const late = main.texts.save(actOf(owner), { id: 'a', expected: 1, draft });
    await expect(late).rejects.toThrow('changed');
    const nowhere = main.texts.save(actOf(owner), { id: 'none', expected: 1, draft });
    await expect(nowhere).rejects.toThrow('not found');
  });

  it('a decision counts only for whoever saw the last one, and for a revision that exists', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    const late = main.texts.publish(actOf(owner), { id: 'a', revision: null, expected: 0 });
    await expect(late).rejects.toThrow('changed');
    for (const revision of [0, 2, Number.MAX_SAFE_INTEGER]) {
      const wrong = main.texts.publish(actOf(owner), { id: 'a', revision, expected: 1 });
      await expect(wrong).rejects.toThrow('not found');
    }
    expect(await publicBodies(main)).toStrictEqual(['x']);
  });

  it('visitors get a text only between its dates, and only while the site is on', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a', startsAt: NOW, endsAt: NOW + 10 });
    expect(await publicBodies(main, { now: NOW - 1 })).toStrictEqual([]);
    expect(await publicBodies(main, { now: NOW })).toStrictEqual(['x']);
    expect(await publicBodies(main, { now: NOW + 9 })).toStrictEqual(['x']);
    expect(await publicBodies(main, { now: NOW + 10 })).toStrictEqual([]);
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    expect(await publicBodies(main)).toStrictEqual([]);
  });

  it('staff can see what visitors would get, also while the site is off', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.sites.create(actOf(owner), { id: 'blog', settings: sampleSettings() });
    await givenText(main, owner, { id: 'a', startsAt: NOW, endsAt: NOW + 10 });
    await givenText(main, owner, { id: 'b', site: 'blog' });
    await main.texts.create(actOf(owner), { id: 'c', site: SITE, draft: sampleDraft('draft') });
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    const site = { id: SITE, settings: sampleSettings() };
    expect(await main.texts.forTrial(owner, SITE, NOW)).toMatchObject({
      site,
      texts: [{ textId: 'a', revision: 1 }],
    });
    const later = await main.texts.forTrial(owner, SITE, NOW + 10);
    expect(later).toStrictEqual({ site, texts: [] });
  });

  it('nobody sees that without access, for a site that is not there, or during a restore', async () => {
    const { main, other } = current();
    const owner = await givenSite(main);
    const gone = { ...owner, access: owner.access + 1 };
    await expect(main.texts.forTrial(gone, SITE, NOW)).rejects.toThrow('not allowed');
    await expect(main.texts.forTrial(owner, 'none', NOW)).rejects.toThrow('not found');
    const eva = await givenOwner(other, 'eva');
    await other.backup.beginRestore(actOf(eva), JOB);
    await expect(other.texts.forTrial(eva, SITE, NOW)).rejects.toThrow('restoring');
  });

  it('each site has its own texts, and is switched off alone', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.sites.create(actOf(owner), { id: 'blog', settings: sampleSettings() });
    await givenText(main, owner, { id: 'a', body: 'of the shop' });
    await givenText(main, owner, { id: 'b', body: 'of the blog', site: 'blog' });
    expect(await publicBodies(main)).toStrictEqual(['of the shop']);
    expect(await publicBodies(main, { site: 'blog' })).toStrictEqual(['of the blog']);
    expect(await main.texts.list(SITE)).toMatchObject([{ id: 'a', site: SITE }]);
    expect(await main.texts.list('blog')).toMatchObject([{ id: 'b', site: 'blog' }]);
    await main.sites.use(actOf(owner), { id: 'blog', version: null, expected: 0 });
    expect(await publicBodies(main)).toStrictEqual(['of the shop']);
    expect(await publicBodies(main, { site: 'blog' })).toStrictEqual([]);
  });

  it('a text needs a site', async () => {
    const { main } = current();
    const owner = await givenOwner(main);
    const made = main.texts.create(actOf(owner), { id: 'a', site: SITE, draft: sampleDraft('x') });
    await expect(made).rejects.toThrow('not found');
  });

  it('a text that is made twice is there once, as it was made first', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    const again = main.texts.create(actOf(owner), { id: 'a', site: SITE, draft: sampleDraft('y') });
    await expect(again).rejects.toThrow('taken');
    expect(await publicBodies(main)).toStrictEqual(['x']);
  });

  it('the list shows the newest title and the dates of what is public', async () => {
    const { main, other } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'b', title: 'Beta', isDraft: true });
    await givenText(main, owner, { id: 'a', title: 'Alfa', startsAt: 1, endsAt: 2 });
    const draft = sampleDraft('y', { title: 'Zeta' });
    await main.texts.save(actOf(owner, NOW + 5), { id: 'a', expected: 1, draft });
    const nothing = { published: null, startsAt: null, endsAt: null, before: null };
    expect(await main.texts.list(SITE)).toStrictEqual([
      { ...nothing, id: 'b', site: SITE, title: 'Beta', latest: 1, updatedAt: NOW, decided: 0 },
      {
        id: 'a',
        site: SITE,
        title: 'Zeta',
        published: 1,
        startsAt: 1,
        endsAt: 2,
        latest: 2,
        updatedAt: NOW + 5,
        before: null,
        decided: 1,
      },
    ]);
    expect(await other.texts.list(SITE)).toStrictEqual([]);
    expect(await other.texts.read('a', 9)).toBeNull();
  });

  it('the history has the newest revisions, and always the published one', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    for (const expected of [1, 2, 3]) {
      const draft = sampleDraft(`${expected}`, { url: 'https://example.test/' });
      await main.texts.save(actOf(owner), { id: 'a', expected, draft });
    }
    const found = await main.texts.read('a', 2);
    expect(found?.revisions.map(({ number }) => number)).toStrictEqual([4, 3, 1]);
    expect(found?.revisions[0]).toStrictEqual({
      ...sampleDraft('3', { url: 'https://example.test/' }),
      number: 4,
      author: 'ana',
      createdAt: NOW,
    });
  });
}
