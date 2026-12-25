// A model without intelligence: it copies the sentence that shares most words with the question.
// For the demo and for tests, at no cost.
import { z } from 'zod';
import type { AiProviders } from '../ai/providers.ts';
import { fold } from '../shared/fold.ts';
import { PROVIDERS, REGIONS } from '../shared/values.ts';
import { wordStarts } from '../shared/word-starts.ts';
import { type Ask, type ChatModel, NO_USAGE, type Tried } from './model.ts';
import type { Written } from './model-tasks.ts';
import { CHECKER } from './prompts.ts';
import type { WrittenSentence } from './sentences.ts';

export type Prompted = Pick<Ask<unknown>, 'system' | 'reading' | 'prompt'>;

/** `reply` stands in for the intelligence. `price` is what every call costs, for tests of the limits. */
export function demoModel(reply: (asked: Prompted) => unknown = clerk, price = 0): ChatModel {
  return {
    name: 'demo',
    highestCost: () => Math.max(price, 1),
    async ask<T>(asked: Ask<T>): Promise<Tried<T>> {
      const cost = { usage: NO_USAGE, nanoUsd: price, again: false };
      try {
        const read = asked.schema.safeParse(reply(asked));
        return read.success
          ? { ...cost, result: { ok: true, value: read.data } }
          : { ...cost, result: { ok: false, kind: 'reply', reason: 'bad format' } };
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'unknown';
        return { ...cost, result: { ok: false, kind: 'call', reason } };
      }
    },
  };
}

/** One model that needs no key. Any key of a real provider works too, and opens nothing. */
export function demoProviders(model: ChatModel = demoModel()): AiProviders {
  return {
    all: PROVIDERS.map((id) => ({ id, regions: REGIONS })),
    models: [{ id: 'demo', name: 'Demo', provider: null, price: { in: 0, out: 0 }, judge: 'demo' }],
    connect: (id) => (id === 'demo' ? model : null),
    check: async () => 'works',
  };
}

const Checking = z.object({
  answer: z.array(z.object({ text: z.string(), from: z.array(z.number()) })),
});
const GREETING = /^\s*(?:salut|buna|hello|hi|hey|multumesc|thanks|thank you)[\s!.,a-z]{0,15}$/u;
/** A title word counts once and a word of the sentence twice, so this is a sentence with one word and a fitting title. */
const LOWEST_SCORE = 3;
const SHORTEST_SENTENCE = 8;

/** Answers both prompts of the product. */
export function clerk({ system, reading, prompt }: Prompted): unknown {
  return system === CHECKER ? check(reading, prompt) : write(reading, questionIn(prompt));
}

/** A sentence is right when a paragraph that it names has the same words. */
function check(reading: string, prompt: string): unknown {
  const paragraphs = paragraphsIn(reading);
  const { answer } = Checking.parse(JSON.parse(prompt));
  const sentences = answer.map(({ text, from }, index) => {
    const isThere = paragraphs.some(
      ({ number, words }) => from.includes(number) && words.includes(text),
    );
    return isThere
      ? { sentence: index + 1, problem: '', verdict: 'supported' }
      : { sentence: index + 1, problem: 'Other words.', verdict: 'not supported' };
  });
  return { sentences, tells: 'what was asked' };
}

function questionIn(prompt: string): string {
  return insideOf(/<question>\n/u, '\n</question>', prompt)[0] ?? '';
}

function write(reading: string, question: string): Written {
  if (GREETING.test(fold(question))) {
    return { kind: 'small_talk', sentences: [] };
  }
  const wanted = startsOf(question);
  const [best] = sentencesIn(reading)
    .map(({ above, ...sentence }) => ({
      sentence,
      score: 2 * shared(startsOf(sentence.text), wanted) + shared(startsOf(above), wanted),
    }))
    .toSorted((one, other) => other.score - one.score);
  return best && best.score >= LOWEST_SCORE
    ? { kind: 'answer', sentences: [best.sentence] }
    : { kind: 'unknown', sentences: [] };
}

/** A heading, or a paragraph with its number and all its lines. */
const BLOCK = /^(?:#+ (?<heading>.+)|\[(?<number>\d+)\] (?<words>.+(?:\n(?!#|\[\d+\] ).+)*))$/gmu;

interface Read {
  number: number;
  /** All the headings of its section so far. */
  above: string;
  words: string;
}

function paragraphsIn(reading: string): Read[] {
  return insideOf(/<section by="[a-z]+">\n/u, '\n</section>', reading).flatMap((lines) => {
    let above = '';
    return Array.from(lines.matchAll(BLOCK), ({ groups = {} }) => groups).flatMap(
      ({ heading = '', number = '', words = '' }) => {
        above += ` ${heading}`;
        return words === '' ? [] : [{ number: Number(number), above, words }];
      },
    );
  });
}

/** The text of every such tag. */
function insideOf(opening: RegExp, closing: string, text: string): string[] {
  const [, ...opened] = text.split(opening);
  return opened.flatMap((rest) => rest.split(closing, 1));
}

function sentencesIn(reading: string): (WrittenSentence & { above: string })[] {
  return paragraphsIn(reading).flatMap(({ number, above, words }) =>
    words
      .split(/(?<=[.!?])\s|\n/u)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > SHORTEST_SENTENCE)
      .map((text) => ({ above, text, from: [number] })),
  );
}

function startsOf(text: string): Set<string> {
  return new Set(wordStarts(text));
}

function shared(words: Set<string>, wanted: Set<string>): number {
  return [...words].filter((word) => wanted.has(word)).length;
}
