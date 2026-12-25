// Which passages share the most words with a question. It needs no model and no index.
import { fold } from '../shared/fold.ts';
import type { Passage } from './passages.ts';

/** A word in a title or a heading says more than one below. */
const ABOVE = 3;

interface Counted {
  passage: Passage;
  /** How often each word of the question is in it. */
  counts: Map<string, number>;
  /** How many words it has. */
  length: number;
}

/**
 * For each question the passages that share at least one word with it, the nearest first. BM25: a word counts more when
 * few passages have it, and less when the passage is long.
 */
export function byWords(questions: string[], passages: Passage[]): Passage[][] {
  const asked = questions.map((question) => new Set(termsOf(question)));
  const wanted = new Set(asked.flatMap((terms) => [...terms]));
  if (wanted.size === 0) {
    return asked.map(() => []);
  }
  const all = passages.map((passage) => count(passage, wanted));
  const average = averageLength(all);
  return asked.map((terms) => {
    const rarities = new Map(Array.from(terms, (term) => [term, rarityOf(term, all)]));
    return all
      .map((counted) => ({ passage: counted.passage, score: scoreOf(counted, rarities, average) }))
      .filter(({ score }) => score > 0)
      .toSorted((one, other) => other.score - one.score)
      .map(({ passage }) => passage);
  });
}

/** Only the words of the questions, so that a large website needs little memory. */
function count(passage: Passage, wanted: Set<string>): Counted {
  const above = termsOf(passage.parts.flatMap((part) => part.above).join('\n'));
  const below = termsOf(passage.parts.flatMap((part) => part.paragraphs).join('\n'));
  const counts = new Map<string, number>();
  for (const [terms, weight] of [
    [above, ABOVE],
    [below, 1],
  ] as const) {
    for (const term of terms) {
      if (wanted.has(term)) {
        counts.set(term, (counts.get(term) ?? 0) + weight);
      }
    }
  }
  return { passage, counts, length: above.length * ABOVE + below.length };
}

/** The usual constants of BM25: how fast repeating a word stops counting, and how much a long text loses. */
const SATURATION = 1.2;
const LENGTH_WEIGHT = 0.75;
const HALF = 0.5;

function scoreOf(
  { counts, length }: Counted,
  rarities: Map<string, number>,
  average: number,
): number {
  const lengthFactor = 1 - LENGTH_WEIGHT + (LENGTH_WEIGHT * length) / average;
  let score = 0;
  for (const [term, rarity] of rarities) {
    const times = counts.get(term) ?? 0;
    score += (rarity * times * (SATURATION + 1)) / (times + SATURATION * lengthFactor);
  }
  return score;
}

function rarityOf(term: string, all: Counted[]): number {
  const having = all.filter(({ counts }) => counts.has(term)).length;
  return Math.log(1 + (all.length - having + HALF) / (having + HALF));
}

function averageLength(all: Counted[]): number {
  let total = 0;
  for (const { length } of all) {
    total += length;
  }
  return total / all.length;
}

/** Romanian has many endings for one word. Of its first letters, five found the right part more often than six. */
const STEM_LETTERS = 5;
const WORDS = /[\p{L}\p{N}]{2,}|\p{N}/gu;
const DIGIT = /\p{N}/u;
// Words that are in every text, so they say nothing about which one is meant.
const COMMON_WORDS = new Set(
  (
    'al ai ale am ar are as au ca ce cei cel cu cum da de din ea ei el este eu fi fie ii il in imi isi la le li lor lui ma mai mea mi mie ne ni nu ' +
    'ori pe pot prin sa sau se si sunt te ti tu un una unde unei unui va vreau vad care cand cat ' +
    'the of to and is it you your we our for on with my me can do does be an at or if how what when where which this that have has'
  ).split(' '),
);

function termsOf(text: string): string[] {
  const words = fold(text).match(WORDS) ?? [];
  return words.filter((word) => !COMMON_WORDS.has(word)).map((word) => stemOf(word));
}

/** Of a number or a code, every sign counts. */
function stemOf(word: string): string {
  return DIGIT.test(word) ? word : word.slice(0, STEM_LETTERS);
}
