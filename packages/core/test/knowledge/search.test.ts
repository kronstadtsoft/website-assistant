import { describe, expect, it, vi } from 'vitest';
import type { Embedder } from '../../src/knowledge/embedder.ts';
import type { MeaningDeps } from '../../src/knowledge/learned.ts';
import { createLearner } from '../../src/knowledge/learner.ts';
import { asRead } from '../../src/knowledge/passages.ts';
import { createSearch, type Found, type Search } from '../../src/knowledge/search.ts';
import type { PublishedText } from '../../src/knowledge/text-store.ts';
import { must } from '../../src/shared/must.ts';
import { fillerTexts, sampleDraft, sampleText } from '../../testing/index.ts';
import { openShop, type Shop, SITE } from '../../testing/shop/shop.ts';

const DELIVERY = sampleText('Livrăm în toată țara în trei zile.', {
  textId: 'a',
  title: 'Livrare',
});
const HOURS = sampleText('Deschis zilnic de la nouă.', { textId: 'b' });
const RETURNS = sampleText('Produsele se returnează în 14 zile.', { textId: 'c', title: 'Retur' });
const PAGE = sampleText('Căsuțe pe malul lacului.', { textId: '0', kind: 'page', title: 'Cazare' });
const SMALL = [PAGE, RETURNS, HOURS, DELIVERY];
const LARGE = [...fillerTexts(), ...SMALL];

/** Knows what a few words mean, and nothing of the others. */
function wise(): Embedder & { embed: ReturnType<typeof vi.fn<Embedder['embed']>> } {
  const meanings = [/dorm|căsuț/iu, /livr/iu, /retur/iu, /umplutura/iu];
  const embed = vi.fn<Embedder['embed']>(async (texts) =>
    texts.map((text) => meanings.map((words) => (words.test(text) ? 1 : 0))),
  );
  return { model: 'wise', embed };
}

function meaningOf({ parts: { database, clock } }: Shop, embedder: Embedder): MeaningDeps {
  return { vectors: database.vectors, embedder, clock };
}

/** With `previous`, the question comes after that one. */
async function find(
  search: Search,
  question: string,
  texts: PublishedText[],
  previous: string | null = null,
): Promise<Found> {
  return search.find({ site: SITE, question, previous, texts });
}

function namesOf({ nearest }: Found): string[] {
  return nearest.map(({ textId }) => textId);
}

/** What an answer reads of it, in letters. */
function lengthOf({ passages }: Found): number {
  return passages.map((passage) => asRead(passage)).join('').length;
}

/** The shop has these texts, and the timer has learned them. */
async function learned(texts: PublishedText[], embedder: Embedder): Promise<Shop> {
  const shop = await openShop();
  for (const { textId, title, body } of texts) {
    await shop.publish(textId, sampleDraft(body, { title }));
  }
  await createLearner(meaningOf(shop, embedder)).learn();
  return shop;
}

/** Each of them says the same, a few times. */
function manyPages(count: number, words: string): PublishedText[] {
  return Array.from({ length: count }, (_, index) =>
    sampleText(words.repeat(3), {
      textId: `${words}${index}`,
      kind: 'page',
      title: `Pagina ${index}`,
    }),
  );
}

describe('what is read for a question', () => {
  const words = createSearch(null);

  it('is all of a small site, in the same order for every question', async () => {
    const found = await find(words, 'Livrați în trei zile?', SMALL);
    expect(found.by).toBe('all');
    expect(found.passages.map(({ text }) => text.textId)).toStrictEqual(['a', 'b', 'c', '0']);
    expect(namesOf(found)).toStrictEqual(['a', 'c']);
  });

  it('is what shares most words with it in a larger one', async () => {
    const found = await find(words, 'livrati in tara?', LARGE);
    expect(found).toMatchObject({ by: 'words', nearest: [{ textId: 'a' }] });
    expect(found.passages).toMatchObject([{ parts: [{ paragraphs: [DELIVERY.body] }] }]);
    const nothing = { passages: [], byTeam: [], texts: [], by: 'words', nearest: [] };
    expect(await find(words, 'xyz', LARGE)).toStrictEqual(nothing);
  });

  it('is also what the question before was about', async () => {
    const before = 'Cum fac un retur?';
    expect(namesOf(await find(words, 'Și în 14 zile?', LARGE, before))[0]).toBe('c');
    // What the new question itself is about counts in any case.
    const both = namesOf(await find(words, 'Și livrați?', LARGE, before));
    expect(both.slice(0, 2).toSorted()).toStrictEqual(['a', 'c']);
  });

  it('is not more than an answer can read, and the nearest passage in any case', async () => {
    const found = await find(words, 'umplutura', LARGE);
    expect(lengthOf(found)).toBeGreaterThan(80_000);
    expect(lengthOf(found)).toBeLessThanOrEqual(90_000);
  });

  it('names what the team wrote about it, also when everything is read', async () => {
    const own = sampleText('Livrarea costă 10 lei.', { textId: 'own' });
    const page = sampleText('Livrarea costă 15 lei.', { textId: 'page', kind: 'page' });
    const other = sampleText('Avem parcare.', { textId: 'other' });
    const { byTeam } = await find(words, 'Cât costă livrarea?', [own, page, other]);
    expect(byTeam.map(({ text }) => text.textId)).toStrictEqual(['own']);
  });

  it('is nothing when there is no text', async () => {
    const nothing = { passages: [], byTeam: [], texts: [], by: 'all', nearest: [] };
    expect(await find(words, 'livrare', [])).toStrictEqual(nothing);
  });

  it('does not keep the whole texts, because a model needs seconds and a website can be large', async () => {
    const { passages } = await find(words, 'livrare', SMALL);
    expect(passages[0]?.text).not.toHaveProperty('body');
  });
});

describe('the search by meaning', () => {
  const question = 'Unde pot dormi?';

  it('finds what is said in other words, and reads less than the search by words', async () => {
    const embedder = wise();
    const shop = await learned([...fillerTexts(), DELIVERY, HOURS, RETURNS], embedder);
    const search = createSearch(meaningOf(shop, embedder));
    embedder.embed.mockClear();
    const found = await find(search, question, LARGE);
    expect(found.by).toBe('meaning');
    expect(namesOf(found)[0]).toBe('0');
    expect(lengthOf(found)).toBeLessThan(60_000);
    // The page is new, so it was learned after the question.
    expect(embedder.embed.mock.calls.map(([texts]) => texts)).toStrictEqual([
      [question],
      [`# ${PAGE.title}\n${PAGE.body}`],
    ]);
  });

  it('counts as much as the words that are the same', async () => {
    const embedder = wise();
    const shop = await learned(LARGE, embedder);
    const search = createSearch(meaningOf(shop, embedder));
    const found = await find(search, 'Unde pot dormi? Program zilnic?', LARGE);
    expect(namesOf(found).slice(0, 2).toSorted()).toStrictEqual(['0', 'b']);
  });

  it('keeps what it learned with a question, if visitors get that text', async () => {
    const embedder = wise();
    const shop = await learned(fillerTexts(), embedder);
    const search = createSearch(meaningOf(shop, embedder));
    await shop.publish('a', sampleDraft(DELIVERY.body, { title: DELIVERY.title }));
    const texts = [...fillerTexts(), DELIVERY, { ...HOURS, textId: 'only tried' }];
    await find(search, question, texts);
    embedder.embed.mockClear();
    await find(search, question, texts);
    expect(embedder.embed.mock.calls.map(([sent]) => sent)).toStrictEqual([
      [question],
      [`# ${HOURS.title}\n${HOURS.body}`],
    ]);
  });

  it('does not use what was learned of an older revision', async () => {
    const embedder = wise();
    const shop = await learned(LARGE, embedder);
    const search = createSearch(meaningOf(shop, embedder));
    const newer = { ...DELIVERY, revision: 2, body: 'Avem căsuțe pentru oaspeți obosiți.' };
    const texts = [...fillerTexts(), HOURS, RETURNS, newer];
    expect(namesOf(await find(search, question, texts))[0]).toBe('a');
  });

  it('goes on without a new text that is too long to be learned meanwhile', async () => {
    const embedder = wise();
    const shop = await learned(LARGE, embedder);
    const search = createSearch(meaningOf(shop, embedder));
    const body = Array.from({ length: 60 }, () => 'nou '.repeat(240)).join('\n\n');
    const texts = [...LARGE, sampleText(body, { textId: 'long', title: 'Lung' })];
    const found = await find(search, question, texts);
    expect(found.by).toBe('meaning');
    expect(namesOf(found)[0]).toBe('0');
  });

  it('learns first what is near the question by its words', async () => {
    const embedder = wise();
    const shop = await learned([...LARGE, ...manyPages(80, 'umplutura ')], embedder);
    const search = createSearch(meaningOf(shop, embedder));
    embedder.embed.mockClear();
    const fresh = manyPages(60, 'camere ');
    const near = sampleText('Dormi în corturi.', { textId: 'z', kind: 'page', title: 'Corturi' });
    await find(search, question, [...LARGE, ...manyPages(80, 'umplutura '), ...fresh, near]);
    const [sent] = must(embedder.embed.mock.calls[1]);
    expect([sent.length, sent[0]]).toStrictEqual([50, '# Corturi\nDormi în corturi.']);
  });

  it('goes on with what is known when a new text cannot be learned, and says why', async () => {
    const embedder = wise();
    const shop = await learned(LARGE, embedder);
    const search = createSearch(meaningOf(shop, embedder));
    const failure = new Error('not this one');
    embedder.embed.mockResolvedValueOnce([[1, 0, 0, 0]]).mockRejectedValueOnce(failure);
    const texts = [...LARGE, sampleText('Nou', { textId: 'new' })];
    const found = await find(search, question, texts);
    expect(found).toMatchObject({ by: 'meaning', failure });
    expect(namesOf(found)[0]).toBe('0');
  });

  it('does not let many pages push out what the team wrote', async () => {
    const embedder = wise();
    const pages = manyPages(120, 'Livrare gratuită. ');
    const own = sampleText('Livrarea costă 20 de lei.', { textId: 'own', title: 'Costuri' });
    const texts = [...fillerTexts(), ...pages, own];
    const search = createSearch(meaningOf(await learned(texts, embedder), embedder));
    const found = await find(search, 'Livrare gratuită?', texts);
    expect(found.by).toBe('meaning');
    expect(found.passages.map(({ text }) => text.textId)).toContain('own');
  });

  it('waits for the timer when most of the site is new', async () => {
    const embedder = wise();
    const search = createSearch(meaningOf(await openShop(), embedder));
    expect(await find(search, 'Livrați?', LARGE)).toMatchObject({ by: 'words' });
    expect(embedder.embed).toHaveBeenCalledOnce();
  });

  it('gives way to words when it fails, and says why', async () => {
    const failure = new TypeError('no models today');
    const embed = vi.fn<Embedder['embed']>().mockRejectedValue(failure);
    const search = createSearch(meaningOf(await openShop(), { model: 'broken', embed }));
    const found = await find(search, 'Livrați?', LARGE);
    expect(found).toMatchObject({ by: 'words', nearest: [{ textId: 'a' }], failure });
  });
});
