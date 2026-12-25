import { describe, expect, it } from 'vitest';
import type { Trace } from '../../src/trace/trace.ts';
import { Tracer, traceOfFailure } from '../../src/trace/tracer.ts';
import { testClock, testIds } from '../../testing/index.ts';

const INVALID = { name: 'invalid span', at: 0, ms: 0, ok: false, fields: {} };

/** The trace of one step that says this about its result. */
async function traceOf(described: object): Promise<Trace> {
  const tracer = new Tracer('t', 'answer', testClock());
  await tracer.step(
    'write',
    async () => 'a secret',
    () => described,
  );
  return tracer.end('answered');
}

describe(Tracer, () => {
  it('notes when each step began, how long it took and how it ended', async () => {
    const clock = testClock();
    const tracer = new Tracer('t', 'answer', clock);
    const startedAt = clock.now();
    clock.at += 5;
    const work = tracer.step(
      'write',
      async () => {
        clock.at += 7;
        return 3;
      },
      (calls) => ({ ok: false, calls }),
    );
    expect(await work).toBe(3);
    expect(tracer.end('answered')).toStrictEqual({
      id: 't',
      kind: 'answer',
      site: null,
      startedAt,
      ms: 12,
      outcome: 'answered',
      spans: [{ name: 'write', at: 5, ms: 7, ok: false, fields: { calls: 3 } }],
    });
  });

  it('takes no less than no time, also when the clock is set back', async () => {
    const clock = testClock();
    const tracer = new Tracer('t', 'answer', clock);
    clock.at -= 5;
    await tracer.step('write', async () => {
      clock.at -= 5;
    });
    expect(tracer.end('answered')).toMatchObject({ ms: 0, spans: [{ at: 0, ms: 0, ok: true }] });
  });

  it.each([
    ['a field that is not listed', { calls: 1, question: 'secret' }],
    ['the words of a visitor', { reason: 'Unde e secretul?' }],
    ['a text in place of a number', { calls: 'secret' }],
  ])('keeps nothing of a step with %s', async (_, described) => {
    expect((await traceOf(described)).spans).toStrictEqual([INVALID]);
  });

  it('keeps the first 100 steps', async () => {
    const tracer = new Tracer('t', 'chore', testClock());
    for (let count = 0; count < 101; count += 1) {
      await tracer.step(
        'write',
        async () => count,
        (value) => ({ count: value }),
      );
    }
    const { spans } = tracer.end('done');
    expect(spans.map(({ fields }) => fields.count)).toStrictEqual(
      Array.from({ length: 100 }, (_, index) => index),
    );
  });
});

describe(traceOfFailure, () => {
  it('has the name of the error and not its text', () => {
    const deps = { ids: testIds(), clock: testClock() };
    const trace = traceOfFailure('request', new TypeError('a secret'), deps);
    const fields = { reason: 'TypeError' };
    expect(trace).toMatchObject({ outcome: 'failed: TypeError', spans: [{ ok: false, fields }] });
    expect(JSON.stringify(trace)).not.toContain('secret');
  });
});
