// Prepares the search by meaning, so that no visitor waits for it.
import { grouped } from '../shared/grouped.ts';
import { HOUR, MINUTE } from '../shared/time.ts';
import { learn, type MeaningDeps, modelOf } from './learned.ts';
import { type CutText, cut } from './passages.ts';
import { WHOLE_SITE } from './search.ts';

export interface Learner {
  /** Learns the texts that are new, for a while. Returns how many. The next run goes on with the rest. */
  learn: () => Promise<number>;
}

/** A run begins nothing new after this, and ends well before the next one. */
const WORK_TIME = MINUTE;
const WITHIN = MINUTE / 2;
/** Of a text or of several. A longer text is learned alone. */
const PASSAGES_IN_BATCH = 50;
/** Of texts that fail also alone. The model or the database does not work then. */
const MOST_FAILURES = 3;
/** A database counts letters such as 🏕 in another way. */
const DIFFERENCE = 5000;
const LETTERS = WHOLE_SITE - DIFFERENCE;

/** Two runs at the same time only do the same work twice. */
export function createLearner({ vectors, embedder, clock }: MeaningDeps): Learner {
  const model = modelOf(embedder);

  async function* batches(): AsyncGenerator<CutText[]> {
    const now = clock.now();
    const sites = await vectors.sitesToLearn({ model, now, letters: LETTERS });
    for (const site of turned(sites, now)) {
      const texts = await vectors.missing(site, { model, now });
      yield* grouped(
        turned(texts, now).map((text) => cut(text)),
        ({ passages }) => passages.length,
        PASSAGES_IN_BATCH,
      );
    }
  }

  return {
    async learn() {
      const stopAt = clock.now() + WORK_TIME;
      const failures: unknown[] = [];
      let count = 0;

      function isOver(): boolean {
        return clock.now() >= stopAt || failures.length >= MOST_FAILURES;
      }
      async function learnAll(texts: CutText[]): Promise<void> {
        try {
          await vectors.save(model, await learn(embedder, texts, WITHIN), clock.now());
          count += texts.length;
        } catch (error) {
          if (texts.length === 1) {
            failures.push(error);
            return;
          }
          // One of them can be the reason, and the others wait for nothing.
          for (const text of texts) {
            if (!isOver()) {
              await learnAll([text]);
            }
          }
        }
      }

      for await (const texts of batches()) {
        await learnAll(texts);
        if (isOver()) {
          break;
        }
      }
      if (failures.length > 0) {
        throw failures[0];
      }
      return count;
    },
  };
}

/** Every hour begins with another one, so that a few that always fail do not keep the others waiting for ever. */
function turned<T>(items: T[], now: number): T[] {
  const first = Math.trunc(now / HOUR) % items.length;
  return [...items.slice(first), ...items.slice(0, first)];
}
