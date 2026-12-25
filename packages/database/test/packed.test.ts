import { describe, expect, it } from 'vitest';
import { pack, unpack } from '../src/stores/knowledge/packed.ts';

describe('the vectors of a text', () => {
  it('come back as they were', () => {
    const vectors = [Int8Array.of(127, -127), Int8Array.of(0, 1, -1), Int8Array.of(5)];
    expect(unpack(pack(vectors))).toStrictEqual(vectors);
    expect(unpack(pack([]))).toStrictEqual([]);
  });

  it('come back also when they were a part of something longer', () => {
    const all = Int8Array.of(1, 2, 3, 4);
    expect(unpack(pack([all.subarray(1, 3)]))).toStrictEqual([Int8Array.of(2, 3)]);
  });

  it('are refused when the value is broken', () => {
    expect(() => unpack('AQI=.%')).toThrow(SyntaxError);
  });
});
