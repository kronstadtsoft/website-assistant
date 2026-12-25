// One trace for each request and background job: what happened, how long it took, what failed.
// Only the fields below are accepted, so a visitor's text, an address or a key cannot end up in a trace by mistake.
import { z } from 'zod';
import { SAFE_WORDS } from './failure.ts';

export const MAX_SPANS = 100;

const Code = z.string().regex(SAFE_WORDS);
const Count = z.number().int().nonnegative();
const Fields = z
  .strictObject({
    reason: Code,
    place: Code,
    model: Code,
    prompt: Code,
    calls: Count,
    tokensIn: Count,
    tokensCached: Count,
    tokensOut: Count,
    nanoUsd: Count,
    count: Count,
    masked: Count,
  })
  .partial();
export type Fields = z.infer<typeof Fields>;

export const Span = z.strictObject({
  name: Code,
  at: Count,
  ms: Count,
  ok: z.boolean(),
  fields: Fields,
});
export type Span = z.infer<typeof Span>;

export const Trace = z.strictObject({
  id: Code,
  kind: Code,
  site: Code.nullable(),
  startedAt: Count,
  ms: Count,
  outcome: Code,
  spans: z.array(Span).max(MAX_SPANS),
});
export type Trace = z.infer<typeof Trace>;

export interface TraceStore {
  save: (trace: Trace) => Promise<void>;
  get: (id: string) => Promise<Trace | null>;
  /** Returns how many were deleted. */
  expire: (before: number) => Promise<number>;
}
