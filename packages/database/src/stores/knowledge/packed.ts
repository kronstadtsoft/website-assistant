// The vectors of a text as one value, because a row for each of them would cost as much as a page to write.
import type { Vector } from '@website-assistant/core';

const BETWEEN = '.';

/** Each one in base64, which has no dots. */
export function pack(vectors: Vector[]): string {
  return vectors
    .map(({ buffer, byteOffset, byteLength }) =>
      new Uint8Array(buffer, byteOffset, byteLength).toBase64(),
    )
    .join(BETWEEN);
}

export function unpack(packed: string): Vector[] {
  if (packed === '') {
    return [];
  }
  return packed.split(BETWEEN).map((one) => new Int8Array(Uint8Array.fromBase64(one).buffer));
}
