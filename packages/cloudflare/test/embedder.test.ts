import { describe, expect, it, vi } from 'vitest';
import { type WorkersAi, workersAiEmbedder } from '../src/platform/embedder.ts';

type Run = WorkersAi['run'];

/** As long as those of the real model. The first number says which one it is. */
function vectorOf(first: number): number[] {
  return [first, ...Array.from({ length: 1023 }, () => 0)];
}

/** Its vector of a text says how long that is. */
function ai(
  run: Run = async (_model, { text }) => ({ data: text.map(({ length }) => vectorOf(length)) }),
): ReturnType<typeof vi.fn<Run>> {
  return vi.fn<Run>(run);
}

describe(workersAiEmbedder, () => {
  it('sends no more in one request than the model takes, and keeps the order', async () => {
    const run = ai();
    const small = Array.from({ length: 150 }, (_, index) => 'a'.repeat(index + 1));
    const large = ['b'.repeat(50_000), 'c'.repeat(50_000), 'd'.repeat(70_000), 'e'];
    const texts = [...small, ...large];
    const vectors = await workersAiEmbedder({ run }).embed(texts, 1000);
    expect(vectors.map(([first]) => first)).toStrictEqual(texts.map(({ length }) => length));
    expect(run.mock.calls.map(([, { text }]) => text.length)).toStrictEqual([100, 51, 1, 1, 1]);
  });

  it.each([
    ['too few vectors', { data: [vectorOf(1)] }],
    ['a vector of another model', { data: [vectorOf(1), [1, 2]] }],
    ['something else', { response: 'hello' }],
  ])('does not take %s', async (_, reply) => {
    const run = ai(async () => reply);
    await expect(workersAiEmbedder({ run }).embed(['a', 'b'], 1000)).rejects.toThrow(Error);
  });

  it('gives up after the time that it has, also when the model does not', async () => {
    const run = ai(async () => Promise.withResolvers<null>().promise);
    await expect(workersAiEmbedder({ run }).embed(['a'], 5)).rejects.toThrow('too slow');
    expect(run.mock.calls[0]?.[2].signal.aborted).toBe(true);
  });

  it('asks nothing when there is no time left', async () => {
    const run = ai();
    await expect(workersAiEmbedder({ run }).embed(['a'], 0)).rejects.toThrow('too slow');
    expect(run).not.toHaveBeenCalled();
  });
});
