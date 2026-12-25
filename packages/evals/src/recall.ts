// How often the search finds everything that an answer needs. One test site is so small that it is read whole, so all
// of them are taken for one large website. That is harder than a real one, where a word such as "price" has fewer
// meanings.
import {
  createLearner,
  createSearch,
  type Embedder,
  type Learned,
  type Locale,
  type MeaningDeps,
  type PublishedText,
  type Search,
  systemClock,
} from '@website-assistant/core';
import { mask } from '@website-assistant/core/measuring';
import { textsOf } from './as-site.ts';
import type { Share } from './share.ts';
import type { Question, TestSite } from './test-site.ts';

export interface Recall {
  lang: Locale;
  share: Share;
  /** The questions for which something was missing. */
  missed: string[];
}

/**
 * Looks for the answers of `sites` among the texts of `all` sites, in all languages. By words only when there is no
 * `embedder`.
 */
export async function recallOf(
  sites: TestSite[],
  all: TestSite[],
  embedder: Embedder | null,
): Promise<Recall[]> {
  const texts = all.flatMap((site) => textsOf(site).map((text) => ofSite(site, text)));
  const meaning = embedder && (await learned(texts, embedder));
  const look = { texts, search: createSearch(meaning), by: meaning ? 'meaning' : 'words' };
  const recalls: Recall[] = [];
  for (const [lang, same] of Map.groupBy(sites, (site) => site.lang)) {
    const missed: string[] = [];
    const questions = same.flatMap((site) =>
      site.questions.map((question) => ({ site, question })),
    );
    const answerable = questions.filter(({ question }) => question.gold.length > 0);
    for (const { site, question } of answerable) {
      if (!(await isFound(look, site, question))) {
        missed.push(`${site.id}/${question.id}`);
      }
    }
    const { length } = answerable;
    recalls.push({ lang, share: { of: length - missed.length, all: length }, missed });
  }
  return recalls;
}

function ofSite({ id }: TestSite, text: PublishedText): PublishedText {
  return { ...text, textId: `${id} ${text.textId}` };
}

/** Learns these texts as the timer of an installation does, and keeps that in memory. */
async function learned(texts: PublishedText[], embedder: Embedder): Promise<MeaningDeps> {
  const known: Learned[] = [];
  const meaning: MeaningDeps = {
    embedder,
    clock: systemClock,
    vectors: {
      ofSite: async () => known,
      sitesToLearn: async () => ['all'],
      async missing() {
        const names = new Set(known.map(({ textId }) => textId));
        return texts.filter(({ textId }) => !names.has(textId));
      },
      async save(_, more) {
        known.push(...more);
      },
      forget: async () => 0,
    },
  };
  // One run of the timer learns only for a while.
  const { learn } = createLearner(meaning);
  while (known.length < texts.length) {
    if ((await learn()) === 0) {
      throw new Error('Nothing was learned.');
    }
  }
  return meaning;
}

interface Look {
  texts: PublishedText[];
  search: Search;
  by: string;
}

async function isFound(
  { texts, search, by }: Look,
  { id: site }: TestSite,
  { id, q: question, before, gold, also }: Question,
): Promise<boolean> {
  const found = await search.find({
    site,
    question: mask(question).text,
    previous: before === undefined ? null : mask(before).text,
    texts,
  });
  if (found.by !== by) {
    throw new Error(`${id} was searched by: ${found.by}`, { cause: found.failure });
  }
  const passages = new Set(found.passages);
  // Half a page can lack the exception that the answer needs.
  const whole = found.texts.filter((one) => one.passages.every((passage) => passages.has(passage)));
  const read = new Set(whole.map(({ text }) => text.textId));
  return [gold, ...also].some((way) => way.every((one) => read.has(`${site} ${one}`)));
}
