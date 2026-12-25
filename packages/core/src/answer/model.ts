// What the core needs from an AI provider.
import type { z } from 'zod';
import type { ModelCost, Usage } from '../chat/turn.ts';

export const NO_USAGE: Usage = { fresh: 0, cacheRead: 0, cacheWrite: 0, out: 0 };

export function sumOf(one: Usage, other: Usage): Usage {
  return {
    fresh: one.fresh + other.fresh,
    cacheRead: one.cacheRead + other.cacheRead,
    cacheWrite: one.cacheWrite + other.cacheWrite,
    out: one.out + other.out,
  };
}

/** One entry for each model. */
export function byModel(costs: readonly ModelCost[]): ModelCost[] {
  const sums = new Map<string, ModelCost>();
  for (const { model, calls, usage, nanoUsd } of costs) {
    const before = sums.get(model) ?? { model, calls: 0, usage: NO_USAGE, nanoUsd: 0 };
    sums.set(model, {
      model,
      calls: before.calls + calls,
      usage: sumOf(before.usage, usage),
      nanoUsd: before.nanoUsd + nanoUsd,
    });
  }
  return [...sums.values()];
}

export interface Ask<T> {
  /** The instructions, the same for every site. */
  system: string;
  /** What the website says. It is data and holds no instructions, so it is not a part of `system`. */
  reading: string;
  /** What to do with it. */
  prompt: string;
  schema: z.ZodType<T>;
  maxOut: number;
  /** Whether the next question will have the same `reading`. Then it is worth the price of keeping it at the provider. */
  keepReading: boolean;
}

/** What came of one call. */
export interface Tried<T> {
  /** "call": no usable reply came back. "reply": the model answered in a form that cannot be used. */
  result: { ok: true; value: T } | { ok: false; kind: 'call' | 'reply'; reason: string };
  usage: Usage;
  /** The highest price when nobody can tell what the provider will bill. */
  nanoUsd: number;
  /** True when the same call can go well a moment later. */
  again: boolean;
}

export interface ChatModel {
  /** For people, and another one for each choice that a site has. */
  name: string;
  /** The highest possible cost of one call. */
  highestCost: (ask: Ask<unknown>) => number;
  /** Calls once, and gives up after so many milliseconds. It never throws, and a reason never holds the question. */
  ask: <T>(ask: Ask<T>, within: number) => Promise<Tried<T>>;
}

/** "budget": the money that is left is not enough, and nothing was sent. */
export type Reply<T> = ModelCost &
  ({ ok: true; value: T } | { ok: false; kind: 'budget' | 'call' | 'reply'; reason: string });
