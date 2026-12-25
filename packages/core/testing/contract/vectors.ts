import { expect, it } from 'vitest';
import type { Database } from '../../src/database.ts';
import type { Learned } from '../../src/knowledge/vector-store.ts';
import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import { sampleDraft, sampleSettings, sampleText } from '../samples.ts';
import { actOf, type Current, givenText, NOW, SITE } from './given.ts';
import { givenWebsite, pagesOf, readsAll, textOf } from './given-website.ts';

const MODEL = 'model 1';

/** The texts of the site that nobody has learned. */
async function missing(
  { vectors }: Database,
  more: { model?: string; now?: number } = {},
): Promise<string[]> {
  const texts = await vectors.missing(SITE, { model: MODEL, now: NOW, ...more });
  return texts.map(({ textId, revision }) => `${textId} ${revision}`).toSorted();
}

/** What was learned about a text, with a vector that says which one it is. */
function learned(textId: string, revision = 1): Learned {
  return {
    textId,
    revision,
    vectors: [Int8Array.of(textId.length, -revision), Int8Array.of(0, 1)],
  };
}

export function vectorTests(current: Current): void {
  it('are missing for the texts and pages that visitors get, until they are learned', async () => {
    const { main, other } = current();
    const ana = await givenWebsite(main);
    await givenText(main, ana, { id: 'a', body: 'unu' });
    await givenText(main, ana, { id: 'b', isDraft: true });
    await givenText(main, ana, { id: 'c', startsAt: NOW + DAY });
    await readsAll(main, { '/meniu': textOf('pizza'), '/gol': { state: 'no text', text: 'none' } });
    const { id } = must((await pagesOf(main))['/meniu']);
    expect(await missing(main)).toStrictEqual(['a 1', `${id} ${NOW}`]);
    expect(await missing(main, { now: NOW + DAY })).toStrictEqual(['a 1', 'c 1', `${id} ${NOW}`]);
    const waiting = await main.vectors.missing(SITE, { model: MODEL, now: NOW });
    expect(waiting).toContainEqual(sampleText('unu'));
    const all = [learned('a'), learned(id, NOW)];
    await main.vectors.save(MODEL, all, NOW);
    expect(await missing(main)).toStrictEqual([]);
    expect(new Set(await main.vectors.ofSite(SITE, MODEL))).toStrictEqual(new Set(all));
    expect(await other.vectors.ofSite(SITE, MODEL)).toStrictEqual([]);
  });

  it('are missing again after a new revision, and with another model', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await givenText(main, ana, { id: 'a' });
    await main.vectors.save(MODEL, [learned('a')], NOW);
    await main.texts.save(actOf(ana), { id: 'a', expected: 1, draft: sampleDraft('doi') });
    expect(await missing(main)).toStrictEqual([]);
    await main.texts.publish(actOf(ana), { id: 'a', expected: 1, revision: 2 });
    expect(await missing(main)).toStrictEqual(['a 2']);
    await main.vectors.save(MODEL, [learned('a', 2)], NOW);
    expect(await main.vectors.ofSite(SITE, MODEL)).toStrictEqual([learned('a', 2)]);
    expect(await missing(main, { model: 'model 2' })).toStrictEqual(['a 2']);
    await main.vectors.save('model 2', [learned('a', 2)], NOW);
    expect(await main.vectors.ofSite(SITE, MODEL)).toStrictEqual([]);
  });

  it('are to be learned only where there is too much to read all of it', async () => {
    const { main, other } = current();
    const ana = await givenWebsite(main);
    await main.sites.create(actOf(ana), { id: 'two', settings: sampleSettings() });
    await givenText(main, ana, { id: 'a', title: 'Doi', body: 'șase' });
    await givenText(main, ana, { id: 'b', title: 'Doi', body: 'șase' });
    await givenText(main, ana, { id: 'c', site: 'two', title: 'Doi', body: 'șase' });
    const moment = { model: MODEL, now: NOW };
    expect(await main.vectors.sitesToLearn({ ...moment, letters: 6 })).toStrictEqual([SITE, 'two']);
    expect(await main.vectors.sitesToLearn({ ...moment, letters: 13 })).toStrictEqual([SITE]);
    expect(await main.vectors.sitesToLearn({ ...moment, letters: 14 })).toStrictEqual([]);
    expect(await other.vectors.sitesToLearn({ ...moment, letters: 0 })).toStrictEqual([]);
    await main.vectors.save(MODEL, [learned('a')], NOW);
    expect(await main.vectors.sitesToLearn({ ...moment, letters: 13 })).toStrictEqual([SITE]);
    await main.vectors.save(MODEL, [learned('b')], NOW);
    expect(await main.vectors.sitesToLearn({ ...moment, letters: 13 })).toStrictEqual([]);
  });

  it('are not kept for a revision that visitors do not get', async () => {
    const { main } = current();
    const ana = await givenWebsite(main);
    await givenText(main, ana, { id: 'a' });
    await givenText(main, ana, { id: 'draft', isDraft: true });
    const all = [learned('a', 2), learned('draft'), learned('nothing')];
    await main.vectors.save(MODEL, all, NOW);
    expect(await main.vectors.ofSite(SITE, MODEL)).toStrictEqual([]);
  });

  it('are forgotten when visitors do not get the text any more', async () => {
    const { main, other } = current();
    const ana = await givenWebsite(main);
    await givenText(main, ana, { id: 'a' });
    await givenText(main, ana, { id: 'b', endsAt: NOW + DAY });
    await main.vectors.save(MODEL, [learned('a'), learned('b')], NOW);
    expect(await main.vectors.forget(NOW)).toBe(0);
    expect(await other.vectors.forget(NOW + DAY)).toBe(0);
    expect(await main.vectors.forget(NOW + DAY)).toBe(1);
    expect(await main.vectors.ofSite(SITE, MODEL)).toStrictEqual([learned('a')]);
    await main.texts.save(actOf(ana), { id: 'a', expected: 1, draft: sampleDraft('doi') });
    await main.texts.publish(actOf(ana), { id: 'a', expected: 1, revision: 2 });
    expect(await main.vectors.forget(NOW)).toBe(1);
  });
}
