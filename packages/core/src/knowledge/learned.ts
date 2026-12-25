// Turns passages into vectors, for the search by meaning.
import type { Clock } from '../shared/time.ts';
import type { Embedder } from './embedder.ts';
import { asRead, CUT, type CutText } from './passages.ts';
import type { Learned, VectorStore } from './vector-store.ts';
import { vectorFrom } from './vectors.ts';

/** What the search by meaning needs. */
export interface MeaningDeps {
  /** What was learned before. */
  vectors: VectorStore;
  embedder: Embedder;
  clock: Clock;
}

/** The name under which vectors are kept. What was learned from passages that were cut in another way does not count. */
export function modelOf({ model }: Embedder): string {
  return `${model} ${CUT}`;
}

/** One vector for each passage. */
export async function learn(
  embedder: Embedder,
  texts: CutText[],
  within: number,
): Promise<Learned[]> {
  const passages = texts.flatMap((text) => text.passages.map((passage) => asRead(passage)));
  const all = passages.length === 0 ? [] : await embedder.embed(passages, within);
  if (all.length !== passages.length) {
    throw new Error('not one vector for each passage');
  }
  const vectors = all.map((numbers) => vectorFrom(numbers));
  return texts.map(({ text: { textId, revision }, passages: own }) => ({
    textId,
    revision,
    vectors: vectors.splice(0, own.length),
  }));
}
