// Vectors with one byte for each number. That is precise enough to compare them, and a large website fits in memory.

export type Vector = Int8Array<ArrayBuffer>;

const LARGEST = 127;

/** Only its direction says something, so the largest number becomes the largest byte. */
export function vectorFrom(numbers: number[]): Vector {
  let largest = 0;
  for (const number of numbers) {
    largest = Math.max(largest, Math.abs(number));
  }
  return Int8Array.from(numbers, (number) => Math.round((number / (largest || 1)) * LARGEST));
}

/** From -1 to 1. The cosine of the angle between them. A plain loop, because a large website has millions of numbers. */
export function nearness(one: Vector, other: Vector): number {
  let [product, ofOne, ofOther] = [0, 0, 0];
  for (let index = 0; index < one.length; index += 1) {
    const [here, there] = [one[index] ?? 0, other[index] ?? 0];
    product += here * there;
    ofOne += here * here;
    ofOther += there * there;
  }
  return product / (Math.sqrt(ofOne * ofOther) || 1);
}
