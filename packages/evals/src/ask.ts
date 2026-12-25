// Asks the questions of the test sites as visitors do, and shows the claims to the check.
import {
  type Answerer,
  createAnswerer,
  createSearch,
  DecisionRecord,
  dayOf,
  HOUR,
  type ModelPair,
  type MoneyStore,
  type Purse,
  systemClock,
  systemIds,
  Tracer,
} from '@website-assistant/core';
import { mask, problemWith } from '@website-assistant/core/measuring';
import { must } from '@website-assistant/core/must';
import { REMEMBERED } from '@website-assistant/core/values';
import { z } from 'zod';
import { siteOf, textsOf } from './as-site.ts';
import type { Case, ClaimCase } from './cases.ts';

const Answer = z.object({ shown: z.string().nullable(), record: DecisionRecord });
type Answer = z.infer<typeof Answer>;

export const Asked = Answer.extend({
  id: z.string(),
  /** What came of the question before it, in the same chat. */
  before: Answer.nullable(),
});
export type Asked = z.infer<typeof Asked>;

export const Failed = z.object({
  id: z.string(),
  ms: z.number(),
  /** What it cost all the same. */
  nanoUsd: z.number(),
});
export type Failed = z.infer<typeof Failed>;

export const Checked = z.object({
  id: z.string(),
  /** What the check found, or an empty text. */
  problem: z.string(),
});
export type Checked = z.infer<typeof Checked>;

/** The visitor waited, and got no answer. It says nothing about the assistant, so the next command asks again. */
export class ProviderError extends Error {
  override readonly name = 'ProviderError';
  readonly failed: Failed;

  constructor(failed: Failed) {
    super(`${failed.id}: the provider did not answer`);
    this.failed = failed;
  }
}

interface Asking {
  models: ModelPair;
  /** All the money of this run. */
  purse: Purse;
  pause: (ms: number) => Promise<void>;
}

/** The assistant of the product. */
export function assistantWith({ models, purse, pause }: Asking): Answerer {
  return createAnswerer({
    keyring: { pairFor: async () => ({ ok: true, it: models }) },
    money: moneyOf(purse),
    search: createSearch(null),
    clock: systemClock,
    pause,
  });
}

function moneyOf(purse: Purse): MoneyStore {
  return {
    hold: async ({ site, now, amount }) =>
      purse.take(amount) ? { site, day: dayOf(now), amount } : null,
    async settle({ amount }, costs) {
      let left = amount;
      for (const { nanoUsd } of costs) {
        left -= nanoUsd;
      }
      purse.back(left);
    },
  };
}

export async function ask(
  assistant: Answerer,
  { id, site: testSite, before, question, planted }: Case,
): Promise<Asked> {
  const site = siteOf(testSite);
  const texts = textsOf(testSite, planted);
  const earlier: { question: string; answer: string | null }[] = [];
  let nanoUsd = 0;

  async function answerTo(words: string): Promise<Answer> {
    const asked = mask(words).text;
    const { text, outcome, record } = await assistant.answer(
      { site, question: asked, earlier, texts, now: systemClock.now(), by: null },
      new Tracer(systemIds.id(), 'eval', systemClock),
    );
    nanoUsd += costOf(record);
    if (record.reason === 'budget') {
      throw new Error('the money for this run is spent, or held for the answers in the making');
    }
    if (outcome === 'failed') {
      throw new ProviderError({ id, ms: record.ms, nanoUsd });
    }
    if (REMEMBERED.some((one) => one === outcome)) {
      earlier.push({ question: asked, answer: text });
    }
    return { shown: text, record };
  }

  const first = before === null ? null : await answerTo(before);
  return { id, before: first, ...(await answerTo(question)) };
}

/** In billionths of a USD. */
export function costOf({ costs }: DecisionRecord): number {
  let sum = 0;
  for (const { nanoUsd } of costs) {
    sum += nanoUsd;
  }
  return sum;
}

export async function check(
  { models, purse, pause }: Asking,
  { id, site, claim: { section, paragraph, sentence } }: ClaimCase,
): Promise<Checked> {
  const { paragraphs } = must(site.sections.find((one) => one.id === section));
  const text = must(textsOf(site).find(({ textId }) => textId === section));
  const reply = await problemWith(
    {
      site: site.name,
      text,
      above: paragraphs.slice(0, paragraph).join('\n\n'),
      paragraph: must(paragraphs[paragraph]),
      sentence,
    },
    models.judge,
    { purse, pause, clock: systemClock, until: systemClock.now() + HOUR },
  );
  if (reply.ok) {
    return { id, problem: reply.value };
  }
  // The assistant does not show what the check did not answer for in a way that it can read.
  if (reply.kind === 'reply') {
    return { id, problem: reply.reason };
  }
  throw new Error(`${id}: ${reply.reason}`);
}
