// One answer, with models that a test can let fail, and all that is around it.
import { vi } from 'vitest';
import { type Answered, type Answerer, createAnswerer } from '../src/answer/answerer.ts';
import type { Pause } from '../src/answer/ask-within.ts';
import { clerk } from '../src/answer/demo-model.ts';
import { type Ask, NO_USAGE, type Tried } from '../src/answer/model.ts';
import type { ModelCost } from '../src/chat/turn.ts';
import { createSearch } from '../src/knowledge/search.ts';
import type { MoneyStore } from '../src/money/money.ts';
import { Tracer } from '../src/trace/tracer.ts';
import {
  keyringOf,
  type RecordedModel,
  recordedModel,
  sampleSettings,
  sampleText,
  type TestClock,
  testClock,
} from './index.ts';

export const HOURS = 'Suntem deschiși vineri între 9:00 și 18:00.';
export const REQUEST: Omit<Parameters<Answerer['answer']>[0], 'now' | 'by'> = {
  site: { id: 'shop', settings: sampleSettings({ caps: { month: 5, day: 1, warnAt: 80 } }) },
  question: 'Când sunteți deschiși vineri?',
  earlier: [],
  texts: [sampleText(HOURS)],
};
/** What one call may cost at most, and what it really costs. */
export const WRITER = { name: 'writer', highest: 100, real: 7 };
export const JUDGE = { name: 'judge', highest: 10, real: 3 };
/** The writer and the check, in two rounds with two tries. */
export const HELD = 2 * 2 * (100 + 10);

export function spent({ name, real }: typeof WRITER, calls: number): ModelCost {
  return { model: name, calls, usage: NO_USAGE, nanoUsd: calls * real };
}

/** It costs as much as a call that goes well, unless it says something else. */
type Failure = Pick<Tried<unknown>, 'again'> & { nanoUsd?: number };
export const BUSY: Failure = { again: true };
export const FINAL: Failure = { again: false };

type TestModel = RecordedModel & {
  /** How long each call was allowed to take. */
  allowed: number[];
};

/** Fails as `failures` say, one for each call. Null is a call that goes well, and so are all later ones. */
function modelOf(
  { name, highest, real }: typeof WRITER,
  failures: (Failure | null)[],
  { reply = clerk, clock, takes = 0 }: Pick<Options, 'reply' | 'takes'> & { clock: TestClock },
): TestModel {
  const inner = recordedModel(reply, real);
  const allowed: number[] = [];
  const left = [...failures];
  return {
    ...inner,
    name,
    allowed,
    highestCost: () => highest,
    async ask<T>(asked: Ask<T>, within: number): Promise<Tried<T>> {
      allowed.push(within);
      clock.at += takes;
      const tried = await inner.ask(asked, within);
      const failure = left.shift();
      return failure
        ? { ...tried, ...failure, result: { ok: false, kind: 'call', reason: 'http 529' } }
        : tried;
    },
  };
}

interface Setup {
  writer: TestModel;
  judge: TestModel;
  hold: ReturnType<typeof vi.fn<MoneyStore['hold']>>;
  settle: ReturnType<typeof vi.fn<MoneyStore['settle']>>;
  pause: ReturnType<typeof vi.fn<Pause>>;
  answer: (request?: typeof REQUEST) => Promise<Answered>;
}

interface Options {
  cap?: number;
  writer?: (Failure | null)[];
  judge?: (Failure | null)[];
  /** What the writer writes. */
  reply?: typeof clerk | undefined;
  /** What the check says. */
  check?: typeof clerk | undefined;
  /** How long every call takes. */
  takes?: number | undefined;
}

/** Everything around one answer. */
export function answering({
  cap = Infinity,
  reply,
  check,
  takes,
  ...failures
}: Options = {}): Setup {
  const clock = testClock();
  const writer = modelOf(WRITER, failures.writer ?? [], { reply, takes, clock });
  const judge = modelOf(JUDGE, failures.judge ?? [], { reply: check, takes, clock });
  const hold = vi.fn<MoneyStore['hold']>(async ({ site, amount }) =>
    amount <= cap ? { site, day: '2026-01-15', amount } : null,
  );
  const settle = vi.fn<MoneyStore['settle']>();
  const pause = vi.fn<Pause>(async () => {});
  const money = { hold, settle };
  const keyring = keyringOf({ writer, judge });
  const { answer } = createAnswerer({
    keyring,
    money,
    search: createSearch(null),
    clock,
    pause,
  });
  const tracer = new Tracer('t', 'answer', clock);
  return {
    writer,
    judge,
    hold,
    settle,
    pause,
    answer: async (request = REQUEST) => answer({ ...request, now: clock.now(), by: null }, tracer),
  };
}
