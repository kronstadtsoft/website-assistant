import { type Ask, NO_USAGE, type Usage } from '@website-assistant/core';
import { z } from 'zod';
import type { ModelSpec } from './catalogue.ts';

/** USD for a million tokens is a thousand billionths of a dollar for one token. */
const NANO_PER_TOKEN = 1000;
/** Without it, 0.1 + 0.2 would round up to the next whole number. */
const ROUNDING_ERROR = 1e-6;

export function costOf(spec: ModelSpec, { fresh, cacheRead, cacheWrite, out }: Usage): number {
  const price =
    fresh * spec.in + cacheRead * spec.cacheRead + cacheWrite * spec.cacheWrite + out * spec.out;
  const { over, times } = spec.long ?? { over: Number.POSITIVE_INFINITY, times: 1 };
  const factor = fresh + cacheRead + cacheWrite > over ? times : 1;
  return Math.ceil(price * factor * NANO_PER_TOKEN - ROUNDING_ERROR);
}

/**
 * The most that one call should cost: nothing is read from the cache, and the thinking and the reply are as long as
 * allowed. Nobody can count the tokens before the provider does. Text that takes even more of them is still counted at
 * its real cost.
 */
export function highestCostOf(
  spec: ModelSpec,
  { system, reading, prompt, schema, maxOut, keepReading }: Ask<unknown>,
): number {
  const tokens = mostTokensIn(system + reading + prompt + JSON.stringify(z.toJSONSchema(schema)));
  const sent = keepReading ? { cacheWrite: tokens } : { fresh: tokens };
  return costOf(spec, { ...NO_USAGE, ...sent, out: maxOut + spec.thinking });
}

/** What the library and the provider add around the text. */
const TOKENS_AROUND = 500;

/** Romanian and English text take about 3 to 4 bytes for a token, a list of numbers or prices about 2. */
function mostTokensIn(text: string): number {
  return Math.ceil(new TextEncoder().encode(text).length / 2) + TOKENS_AROUND;
}
