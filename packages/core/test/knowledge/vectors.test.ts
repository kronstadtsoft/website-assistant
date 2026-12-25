import { describe, expect, it } from 'vitest';
import { nearness, vectorFrom } from '../../src/knowledge/vectors.ts';

describe('a vector', () => {
  it('keeps its direction in one byte for each number', () => {
    expect(vectorFrom([0.5, -1, 0.25])).toStrictEqual(Int8Array.of(64, -127, 32));
    expect(vectorFrom([0, 0])).toStrictEqual(Int8Array.of(0, 0));
  });

  it('is near another one that points the same way', () => {
    const north = vectorFrom([0, 2]);
    const others = [
      [0, 7],
      [3, 0],
      [0, -1],
    ].map((numbers) => nearness(north, vectorFrom(numbers)));
    expect(others).toStrictEqual([1, 0, -1]);
  });

  it('that says nothing is near none', () => {
    expect(nearness(vectorFrom([0, 0]), vectorFrom([1, 1]))).toBe(0);
  });
});
