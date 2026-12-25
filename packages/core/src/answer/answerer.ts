// Answers a question about a site, from its texts and with its money. Visitors get these answers, and staff who try one.
import type { Keyring } from '../ai/keyring.ts';
import type { DecisionRecord } from '../chat/turn.ts';
import type { Found, Search } from '../knowledge/search.ts';
import type { PublishedText } from '../knowledge/text-store.ts';
import { capsOf, createPurse, type MoneyStore } from '../money/money.ts';
import type { Person } from '../people/roles.ts';
import type { Site } from '../site/site-store.ts';
import { failureOf } from '../trace/failure.ts';
import type { Describe, Tracer } from '../trace/tracer.ts';
import type { Means } from './ask-within.ts';
import { type Composed, compose, withoutModel } from './compose.ts';
import { createModels, type Exchange, highestCostOf } from './model-tasks.ts';
import { createReading } from './reading.ts';
import { createTrust } from './trust.ts';

/** So long the models may take together. The chat gives up a little later. */
const ANSWER_TIME = 45_000;

interface AnswerRequest {
  site: Site;
  question: string;
  /** The last questions of the same chat, the newest one at the end. */
  earlier: Exchange[];
  /** All that it may be answered from. */
  texts: PublishedText[];
  /** When it was asked. */
  now: number;
  /** The colleague who tries it, or null for a visitor. */
  by: Person | null;
}

export interface Answered extends Composed {
  record: DecisionRecord;
}

export interface Answerer {
  answer: (request: AnswerRequest, tracer: Tracer) => Promise<Answered>;
}

export interface AnswererParts extends Pick<Means, 'clock' | 'pause'> {
  keyring: Pick<Keyring, 'pairFor'>;
  money: MoneyStore;
  search: Search;
}

/**
 * The money for the whole answer is held first, so that no call can go out without it, and settled once.
 * If this stops halfway, the hold is never settled and counts as spent.
 */
export function createAnswerer({ keyring, money, search, clock, pause }: AnswererParts): Answerer {
  async function make(
    { site: { id, settings }, question, earlier, texts, now, by }: AnswerRequest,
    tracer: Tracer,
  ): Promise<Composed> {
    const previous = earlier.at(-1)?.question ?? null;
    const [found, opened] = await Promise.all([
      tracer.step(
        'find',
        async () => search.find({ site: id, question, previous, texts }),
        describeFound,
      ),
      tracer.step(
        'open keys',
        async () => keyring.pairFor(settings.models),
        (tried) => (tried.ok ? { ok: true } : { ok: false, reason: tried.why }),
      ),
    ]);
    // A question like "Hello" has nothing in common with any text, and the writer still knows what to do with it.
    if (found.passages.length === 0 && found.by === 'all') {
      return withoutModel(found, 'no texts');
    }
    if (!opened.ok) {
      return withoutModel(found, 'no model');
    }
    const trust = createTrust(settings, texts);
    const reading = createReading(settings, found, trust);
    const asked = {
      site: settings.name,
      question,
      // The team can have changed its contacts since then.
      earlier: earlier.map(({ question: before, answer }) => ({
        question: before,
        answer: answer === null ? null : trust.hidden(answer),
      })),
      reading,
      isAll: found.by === 'all',
    };
    const nanoUsd = highestCostOf(opened.it, asked);
    const hold = await tracer.step(
      'hold money',
      async () =>
        money.hold({ site: id, amount: nanoUsd, caps: capsOf(settings), now: clock.now(), by }),
      (held) => ({ ok: held !== null, nanoUsd }),
    );
    if (!hold) {
      return withoutModel(found, 'budget');
    }
    const purse = createPurse(hold.amount);
    const models = createModels(opened.it, { clock, pause, until: now + ANSWER_TIME, purse });
    const composed = await compose(found, { asked, trust, models, tracer });
    const { costs } = composed.record;
    // The answer is still good when this fails. The whole hold then counts as spent.
    await Promise.allSettled([tracer.step('settle', async () => money.settle(hold, costs))]);
    return composed;
  }

  return {
    async answer(request, tracer) {
      const composed = await make(request, tracer);
      const ms = clock.now() - request.now;
      return { ...composed, record: { ...composed.record, trace: tracer.id, ms } };
    },
  };
}

/** `reason` always says how the search went, so what went wrong is in `place`. */
function describeFound({ passages, by, failure }: Found): ReturnType<Describe<Found>> {
  const found = { reason: by, count: passages.length };
  if (failure === undefined) {
    return found;
  }
  const { reason, place } = failureOf(failure);
  return { ok: false, ...found, place: [reason, place].filter(Boolean).join(' ') };
}
