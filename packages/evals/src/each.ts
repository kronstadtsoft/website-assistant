import { allDone } from '@website-assistant/core';

/** So many at the same time. After one fails, those that have begun are finished, and no other begins. */
export async function each<T>(
  items: T[],
  atOnce: number,
  work: (item: T) => Promise<void>,
): Promise<void> {
  // The loop that an error leaves closes it for all the others.
  const waiting = (function* all(): Generator<T> {
    yield* items;
  })();
  async function worker(): Promise<void> {
    for (const item of waiting) {
      await work(item);
    }
  }
  await allDone(Array.from({ length: atOnce }, worker));
}
