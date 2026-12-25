// Which passages mean something near a question, also in other words or in another language.
import { must } from '../shared/must.ts';
import { learn, type MeaningDeps, modelOf } from './learned.ts';
import type { CutText, Passage } from './passages.ts';
import { keyOf } from './text-store.ts';
import type { Learned } from './vector-store.ts';
import { nearness, type Vector, vectorFrom } from './vectors.ts';

/** A visitor is waiting. When the model takes longer, the search goes by words. */
const WITHIN = 3000;
/** With less, new texts could not be learned any more. */
const SHORTEST = 300;
/** So many passages can be learned together with a question. */
const MOST_NEW = 50;
/** With less of the site to compare, the right passage is too often among the rest. */
const ENOUGH = 0.5;

interface Alike {
  /** For each question all passages that are learned, the nearest first. */
  orders: Passage[][];
  /** Why new texts could not be learned. The others were enough. */
  failure?: unknown;
}

/** Null while too much of the site is not learned. Of the new texts, the first ones are learned with the question. */
export async function byMeaning(
  { vectors, embedder, clock }: MeaningDeps,
  { site, questions }: { site: string; questions: string[] },
  texts: CutText[],
): Promise<Alike | null> {
  const until = clock.now() + WITHIN;
  const model = modelOf(embedder);
  const [asked, learned] = await Promise.all([
    embedder.embed(questions, WITHIN),
    vectors.ofSite(site, model),
  ]);
  const { known, unknown } = paired(texts, learned);
  const fresh = until - clock.now() < SHORTEST ? [] : firstOf(unknown);
  const enough = countOf(texts) * ENOUGH;
  if (known.length + countOf(fresh) < enough) {
    return null;
  }
  const [added] = await Promise.allSettled([learn(embedder, fresh, until - clock.now())]);
  if (added.status === 'rejected') {
    if (known.length < enough) {
      throw added.reason;
    }
    return { orders: ordersOf(asked, known), failure: added.reason };
  }
  if (fresh.length > 0) {
    // The next question has them then. When this fails, that one learns them again.
    await Promise.allSettled([vectors.save(model, added.value, clock.now())]);
  }
  const all = [...known, ...paired(fresh, added.value).known];
  return { orders: ordersOf(asked, all) };
}

/** Those that can be learned while somebody waits. A long one is left to the timer, and does not stop the others. */
function firstOf(texts: CutText[]): CutText[] {
  let left = MOST_NEW;
  return texts.filter(({ passages }) => {
    const fits = passages.length <= left;
    left -= fits ? passages.length : 0;
    return fits;
  });
}

function countOf(texts: CutText[]): number {
  return texts.flatMap(({ passages }) => passages).length;
}

interface Pair {
  passage: Passage;
  vector: Vector;
}

function paired(texts: CutText[], learned: Learned[]): { known: Pair[]; unknown: CutText[] } {
  const vectorsOf = new Map(learned.map((one) => [keyOf(one), one.vectors]));
  const known: Pair[] = [];
  const unknown: CutText[] = [];
  for (const one of texts) {
    const vectors = vectorsOf.get(keyOf(one.text)) ?? [];
    // Half a text would count twice when it is learned again.
    if (vectors.length === one.passages.length) {
      known.push(
        ...one.passages.map((passage, index) => ({ passage, vector: must(vectors[index]) })),
      );
    } else {
      unknown.push(one);
    }
  }
  return { known, unknown };
}

function ordersOf(questions: number[][], pairs: Pair[]): Passage[][] {
  return questions.map((numbers) => {
    const question = vectorFrom(numbers);
    return pairs
      .map(({ passage, vector }) => ({ passage, score: nearness(question, vector) }))
      .toSorted((one, other) => other.score - one.score)
      .map(({ passage }) => passage);
  });
}
