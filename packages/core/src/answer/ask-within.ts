import type { ModelCost } from '../chat/turn.ts';
import type { Purse } from '../money/money.ts';
import type { Clock } from '../shared/time.ts';
import { type Ask, type ChatModel, NO_USAGE, type Reply, sumOf } from './model.ts';

/** How often a model is asked the same thing. */
export const TRIES = 2;

/** Between three quarters and five quarters of the time, so that many callers do not come back together. */
const WAIT = 400;
const SPREAD = 0.5;

/** The longest that one reply may take. With less than the shortest, a call would only be paid and then given up. */
const LONGEST_CALL = 20_000;
const SHORTEST_CALL = 2000;

export type Pause = (ms: number) => Promise<void>;

/** What all the calls of one answer share. */
export interface Means {
  purse: Purse;
  /** When the whole answer must be there. */
  until: number;
  clock: Clock;
  pause: Pause;
}

/**
 * Asks a model, and once more after a failure that will pass. Nothing is sent unless the purse holds the highest price,
 * so an answer can never cost more than was set aside for it. Nothing is sent either when there is no time left.
 */
export async function askWithin<T>(
  { model, purse, until, clock, pause }: Means & { model: ChatModel },
  ask: Ask<T>,
): Promise<Reply<T>> {
  const highest = model.highestCost(ask);
  const cost: ModelCost = { model: model.name, calls: 0, usage: NO_USAGE, nanoUsd: 0 };
  for (;;) {
    const left = until - clock.now();
    if (left < SHORTEST_CALL) {
      return { ...cost, ok: false, kind: 'call', reason: 'no time left' };
    }
    if (!purse.take(highest)) {
      return { ...cost, ok: false, kind: 'budget', reason: 'cap' };
    }
    const { result, usage, nanoUsd, again } = await model.ask(ask, Math.min(left, LONGEST_CALL));
    // Below zero when a reply cost more than it could. The rest of the answer then has less.
    purse.back(highest - nanoUsd);
    cost.calls += 1;
    cost.nanoUsd += nanoUsd;
    cost.usage = sumOf(cost.usage, usage);
    if (result.ok || !again || cost.calls >= TRIES) {
      return { ...cost, ...result };
    }
    await pause(WAIT * (1 - SPREAD / 2 + Math.random() * SPREAD));
  }
}
