// A question that staff ask to see what a visitor would get. Nothing is stored but its trace, and its money counts.
import type { Answered, Answerer } from '../answer/answerer.ts';
import { mask } from '../chat/mask.ts';
import type { Database } from '../database.ts';
import type { Draft } from '../knowledge/draft.ts';
import type { PublishedText } from '../knowledge/text-store.ts';
import type { Person } from '../people/roles.ts';
import { RefusedError } from '../shared/errors.ts';
import type { Ids } from '../shared/secrets.ts';
import type { Clock } from '../shared/time.ts';
import { ON_SCREEN } from '../shared/values.ts';
import { Tracer } from '../trace/tracer.ts';

export interface Trial {
  site: string;
  question: string;
  /** Takes the place of what visitors get of this text now. Its dates do not count. */
  instead: { id: string; draft: Draft } | null;
}

export type TrialResult = Pick<Answered, 'text' | 'outcome' | 'record'>;

export interface TrialDeps {
  database: Pick<Database, 'texts' | 'traces'>;
  answerer: Answerer;
  clock: Clock;
  ids: Ids;
}

/** It also works while the assistant is off, with the settings that would be used. */
export async function tryQuestion(
  { database, answerer, clock, ids }: TrialDeps,
  by: Person,
  { site: id, question, instead }: Trial,
): Promise<TrialResult> {
  const now = clock.now();
  const { site, texts } = await database.texts.forTrial(by, id, now);
  const tracer = new Tracer(ids.id(), 'trial', clock);
  tracer.site = id;
  try {
    const { text, outcome, record } = await answerer.answer(
      {
        site,
        question: mask(question).text,
        earlier: [],
        texts: instead ? withDraft(texts, instead) : texts,
        now,
        by,
      },
      tracer,
    );
    // The answer is still good without its trace.
    await Promise.allSettled([database.traces.save(tracer.end(outcome))]);
    return { text, outcome, record };
  } catch (error) {
    tracer.fail(error);
    // Whoever may not ask any more leaves nothing behind.
    if (!(error instanceof RefusedError)) {
      await Promise.allSettled([database.traces.save(tracer.end('error'))]);
    }
    throw error;
  }
}

function withDraft(
  texts: PublishedText[],
  { id, draft: { title, body, url, isExact } }: NonNullable<Trial['instead']>,
): PublishedText[] {
  const own = { textId: id, revision: ON_SCREEN, title, body, url, isExact };
  return [{ kind: 'text', ...own }, ...texts.filter(({ textId }) => textId !== id)];
}
