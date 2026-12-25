// A model without intelligence: texts are near each other when they share words.
// For the demo and for tests, at no cost.
import { wordStarts } from '../shared/word-starts.ts';
import type { Embedder } from './embedder.ts';

const NUMBERS = 256;
const FACTOR = 31;

export function demoEmbedder(): Embedder {
  return { model: 'demo', embed: async (texts) => texts.map((text) => vectorOf(text)) };
}

/** Every word goes to one of the numbers. */
function vectorOf(text: string): number[] {
  const vector = Array.from({ length: NUMBERS }, () => 0);
  for (const start of wordStarts(text)) {
    let place = 0;
    for (const letter of start) {
      place = (place * FACTOR + (letter.codePointAt(0) ?? 0)) % NUMBERS;
    }
    vector[place] = (vector[place] ?? 0) + 1;
  }
  return vector;
}
