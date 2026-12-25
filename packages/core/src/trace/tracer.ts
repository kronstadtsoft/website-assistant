import type { Ids } from '../shared/secrets.ts';
import type { Clock } from '../shared/time.ts';
import type { AnswerStep, Chore } from '../shared/values.ts';
import { errorName, failureOf, safeWords } from './failure.ts';
import { type Fields, MAX_SPANS, Span, type Trace } from './trace.ts';

/** Says what to record about the result of a step. */
export type Describe<T> = (value: T) => { ok?: boolean } & Fields;

const INVALID: Span = { name: 'invalid span', at: 0, ms: 0, ok: false, fields: {} };

/** For an error that no other trace tells about. */
export function traceOfFailure(
  kind: string,
  error: unknown,
  deps: { ids: Ids; clock: Clock },
): Trace {
  const tracer = new Tracer(deps.ids.id(), kind, deps.clock);
  tracer.fail(error);
  return tracer.end(safeWords(`failed: ${errorName(error)}`));
}

export class Tracer {
  readonly id: string;
  site: string | null = null;
  readonly #kind: string;
  readonly #clock: Clock;
  readonly #startedAt: number;
  readonly #spans: Span[] = [];
  /** The errors that a step has recorded. */
  readonly #known = new Set<unknown>();

  constructor(id: string, kind: string, clock: Clock) {
    this.id = id;
    this.#kind = kind;
    this.#clock = clock;
    this.#startedAt = clock.now();
  }

  /** Runs a step and records it. One that throws is recorded as failed, with what a trace may say about the error. */
  async step<T>(
    name: AnswerStep | Chore,
    run: () => Promise<T>,
    describe?: Describe<T>,
  ): Promise<T> {
    const at = this.#clock.now();
    try {
      const value = await run();
      const { ok = true, ...fields } = describe?.(value) ?? {};
      this.#add({ name, at, ok, fields });
      return value;
    } catch (error) {
      this.#known.add(error);
      this.#add({ name, at, ok: false, fields: failureOf(error) });
      throw error;
    }
  }

  /** Records an error, unless the step in which it happened has done that. */
  fail(error: unknown): void {
    if (!this.#known.has(error)) {
      this.#add({ name: 'failure', at: this.#clock.now(), ok: false, fields: failureOf(error) });
    }
  }

  end(outcome: string): Trace {
    return {
      id: this.id,
      kind: this.#kind,
      site: this.site,
      startedAt: this.#startedAt,
      ms: this.#since(this.#startedAt),
      outcome,
      spans: this.#spans,
    };
  }

  /** Never below zero: a clock can be set back. */
  #since(at: number): number {
    return Math.max(0, this.#clock.now() - at);
  }

  #add({ name, at, ok, fields }: { name: string; at: number; ok: boolean; fields: Fields }): void {
    if (this.#spans.length >= MAX_SPANS) {
      return;
    }
    const sinceStart = Math.max(0, at - this.#startedAt);
    const span = Span.safeParse({ name, at: sinceStart, ms: this.#since(at), ok, fields });
    // A field that does not belong here is dropped with all the others, never stored.
    this.#spans.push(span.success ? span.data : INVALID);
  }
}
