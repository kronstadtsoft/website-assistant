import { describe, expect, it } from 'vitest';
import { demoModel } from '../../src/answer/demo-model.ts';
import type { Ask, ChatModel } from '../../src/answer/model.ts';
import { createModels, highestCostOf } from '../../src/answer/model-tasks.ts';
import type { Reading } from '../../src/answer/reading.ts';
import { createPurse } from '../../src/money/money.ts';
import { must } from '../../src/shared/must.ts';
import { MINUTE } from '../../src/shared/time.ts';
import { sampleText, testClock } from '../../testing/index.ts';
import { readingOf } from '../../testing/reading.ts';

const ROUNDS_AND_TRIES = 4;
const HOURS = 'Deschis de luni.';

function requestFor(reading: Reading): Parameters<typeof highestCostOf>[1] {
  return { site: 'Camping', question: 'Când?', earlier: [], reading, isAll: true };
}

/** Costs one for every character that this model reads. */
function costOf(reader: 'writer' | 'judge', body: string): number {
  const free = { ...demoModel(), highestCost: () => 0 };
  const dear: ChatModel = {
    ...free,
    highestCost: ({ reading, prompt }: Ask<unknown>) => reading.length + prompt.length,
  };
  const pair = { writer: free, judge: free, [reader]: dear };
  return highestCostOf(pair, requestFor(readingOf([sampleText(body)])));
}

describe(highestCostOf, () => {
  it.each(['writer', 'judge'] as const)(
    'counts what the %s reads, each time that it can be asked',
    (reader) => {
      const more = costOf(reader, 'a'.repeat(200)) - costOf(reader, 'a'.repeat(100));
      expect(more).toBe(ROUNDS_AND_TRIES * 100);
    },
  );

  it('counts the longest answer', () => {
    expect(costOf('judge', '')).toBeGreaterThan(ROUNDS_AND_TRIES * 6 * 600);
  });

  it('counts for the check no more than it reads of a long site', () => {
    const body = Array.from({ length: 80 }, () => 'a'.repeat(1000)).join('\n\n');
    const [writer, judge] = [costOf('writer', body), costOf('judge', body)];
    expect(writer).toBeGreaterThan(ROUNDS_AND_TRIES * 80_000);
    expect(judge).toBeLessThan(ROUNDS_AND_TRIES * 60_000);
  });
});

interface Verdict {
  sentence: number;
  problem: string;
  verdict: 'supported' | 'not supported';
}
const YES: Verdict = { sentence: 1, problem: '', verdict: 'supported' };
const NO: Verdict = { sentence: 1, problem: 'Altfel.', verdict: 'not supported' };

/** What is wrong with a sentence when the second model says this. */
async function problemWhen(sentences: Verdict[]): Promise<unknown> {
  const reading = readingOf([sampleText(HOURS)]);
  const judge = demoModel(() => ({ sentences, tells: 'what was asked' }));
  const clock = testClock();
  const models = createModels(
    { writer: judge, judge },
    { purse: createPurse(10), clock, pause: async () => {}, until: clock.now() + MINUTE },
  );
  const sentence = { text: HOURS, from: reading.named([2]), isExact: false };
  const evidence = must(reading.around(sentence.from));
  const reply = await models.check(requestFor(reading), { evidence, sentences: [sentence] });
  return reply.ok ? reply.value.problems : reply;
}

describe('the verdict about a sentence', () => {
  const unsaid = 'The sections do not say this.';

  it.each<[string, Verdict[], string]>([
    ['one yes', [YES], ''],
    ['two of them', [YES, YES], ''],
    ['none', [], unsaid],
    ['one about another sentence', [{ ...YES, sentence: 2 }], unsaid],
    ['a yes and a no', [YES, NO], 'Altfel.'],
    ['a no without a reason', [{ ...NO, problem: ' ' }], unsaid],
    ['a no with a very long one', [{ ...NO, problem: 'a'.repeat(900) }], 'a'.repeat(900)],
  ])('is a yes only when every one of them is: %s', async (_, verdicts, problem) => {
    expect(await problemWhen(verdicts)).toStrictEqual([problem]);
  });
});
