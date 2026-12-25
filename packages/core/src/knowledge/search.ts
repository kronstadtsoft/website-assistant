// What the assistant reads for a question. Of a small site it reads everything. Of a larger one it reads the passages
// that are nearest to the question, by the words that they share and by what they mean.
import { byMeaning } from './by-meaning.ts';
import { byWords } from './by-words.ts';
import type { MeaningDeps } from './learned.ts';
import { asRead, type CutText, cut, type Passage } from './passages.ts';
import { inOrder, type PublishedText, type TextName } from './text-store.ts';

interface Query {
  site: string;
  question: string;
  /** The one before it in the same chat. Without that, "And how much is it?" says little. */
  previous: string | null;
  /** All that it may be answered from. */
  texts: PublishedText[];
}

export interface Found {
  passages: Passage[];
  /** What the team wrote about it, the nearest first. Where the website says something else, this is right. */
  byTeam: Passage[];
  /** The whole texts that the passages are from. */
  texts: CutText[];
  /** How they were found. With `all`, the next question gets the same ones. */
  by: 'all' | 'meaning' | 'words';
  /** The texts that have something to do with the question, the nearest one first. */
  nearest: TextName[];
  /** What went wrong with the search by meaning. */
  failure?: unknown;
}

export interface Search {
  find: (query: Query) => Promise<Found>;
}

/**
 * In letters, with the titles. About 30,000 tokens, which every model of the catalogue reads well and at a fair price.
 * A site with less is read whole.
 */
export const WHOLE_SITE = 90_000;
/** Of these, so many are kept for the team. It writes to correct the website, and many pages must not push that out. */
const BY_TEAM = 5000;

/** How much is read of what was found. */
interface Limits {
  /** Of each order. What comes later has nothing to do with the question. */
  places: number;
  letters: number;
}
const BY_WORDS: Limits = { places: Number.POSITIVE_INFINITY, letters: WHOLE_SITE };
/** With 20,000 letters, one question in twenty did not get all that its answer needs. With these, every one did. */
const BY_MEANING: Limits = { places: 50, letters: 60_000 };

/** Without `meaning`, the search goes by words only. */
export function createSearch(meaning: MeaningDeps | null): Search {
  return {
    async find({ site, question, previous, texts }) {
      const all = inOrder(texts).map((text) => cut(text));
      const passages = all.flatMap((text) => text.passages);
      const questions = previous === null ? [question] : [question, `${question}\n${previous}`];
      const near = byWords(questions, passages);
      if (lettersOf(texts) <= WHOLE_SITE) {
        return {
          by: 'all',
          passages,
          byTeam: teamIn(near),
          texts: all,
          nearest: namesOf(together(near)),
        };
      }
      const found: Found = { by: 'words', ...nearestIn(all, near, BY_WORDS) };
      if (!meaning) {
        return found;
      }
      try {
        const inTurn = nearestFirst(all, found.nearest);
        const alike = await byMeaning(meaning, { site, questions }, inTurn);
        if (!alike) {
          return found;
        }
        const { orders, ...problem } = alike;
        return { by: 'meaning', ...nearestIn(all, [...near, ...orders], BY_MEANING), ...problem };
      } catch (error) {
        return { ...found, failure: error };
      }
    },
  };
}

/** The others come after them, in their order. */
function nearestFirst(texts: CutText[], nearest: TextName[]): CutText[] {
  const byName = new Map(texts.map((one) => [one.text, one]));
  const names = new Set([...nearest, ...byName.keys()]);
  return [...names].flatMap((name) => byName.get(name) ?? []);
}

/** Counted like this, the timer knows from the database alone which sites are read whole. */
function lettersOf(texts: PublishedText[]): number {
  let letters = 0;
  for (const { title, body } of texts) {
    letters += title.length + body.length;
  }
  return letters;
}

/** The nearest passages of the team are read first, and then the nearest ones of all. */
function nearestIn(
  texts: CutText[],
  orders: Passage[][],
  { places, letters }: Limits,
): Omit<Found, 'by'> {
  const all = together(orders.map((order) => order.slice(0, places)));
  const byTeam = teamIn(orders);
  const both = new Set([...byTeam, ...all]);
  const passages = firstOf([...both], letters);
  const named = new Set(namesOf(passages));
  return {
    passages,
    byTeam,
    texts: texts.filter(({ text }) => named.has(text)),
    nearest: namesOf(all),
  };
}

function teamIn(orders: Passage[][]): Passage[] {
  const own = orders.map((order) => order.filter(({ text }) => text.kind === 'text'));
  return firstOf(together(own), BY_TEAM);
}

/** The first ones that fit, and in any case the nearest one. */
function firstOf(passages: Passage[], limit: number): Passage[] {
  let length = 0;
  const end = passages.findIndex((passage, index) => {
    length += asRead(passage).length;
    return index > 0 && length > limit;
  });
  return end === -1 ? passages : passages.slice(0, end);
}

function namesOf(passages: Passage[]): TextName[] {
  return [...new Set(passages.map(({ text }) => text))];
}

/** How little the first places of an order differ from each other. With more, what is halfway in two orders would come before the first of one. */
const SMOOTH = 10;

/** One order out of several, by reciprocal rank fusion. What is near the top of one of them is near the top of all. */
function together(orders: Passage[][]): Passage[] {
  const scores = new Map<Passage, number>();
  for (const order of orders) {
    for (const [place, passage] of order.entries()) {
      scores.set(passage, (scores.get(passage) ?? 0) + 1 / (SMOOTH + place));
    }
  }
  return [...scores].toSorted(([, one], [, other]) => other - one).map(([passage]) => passage);
}
