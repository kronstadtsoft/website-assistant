// The two things that a model is asked to do. Whoever holds the AI keys offers these and nothing else,
// so no caller can send a prompt of its own.
import { z } from 'zod';
import { MAX_TEXT } from '../shared/values.ts';
import { askWithin, type Means, TRIES } from './ask-within.ts';
import type { Ask, ChatModel, Reply } from './model.ts';
import { AGAIN, CHECKER, WRITER } from './prompts.ts';
import { asData, type Reading } from './reading.ts';
import { MOST_NAMED, type Sentence, type WrittenSentence } from './sentences.ts';

/** How often an answer is written: once more when the first one does not pass. */
export const ROUNDS = 2;
/** An answer that is longer is not shown, so that its price has a limit. */
const MAX_SENTENCES = 6;
const MAX_SENTENCE = 600;
const MAX_WRITTEN_TOKENS = 1500;
const MAX_VERDICT_TOKENS = 1500;
/** In letters. The writer needs one sentence. */
const MAX_PROBLEM = 300;

const Written = z.object({
  kind: z.enum(['answer', 'small_talk', 'unknown', 'off_topic']),
  sentences: z.array(z.object({ text: z.string(), from: z.array(z.number()) })),
});
export type Written = z.infer<typeof Written>;

const Verdicts = z.object({
  sentences: z.array(
    // The problem comes first, because a verdict is better when its reason was written before it.
    // Models mix up a verdict "no" with an answer that says no to the visitor, so none of these words is a yes or a no.
    z.object({
      sentence: z.number(),
      problem: z.string(),
      verdict: z.enum(['supported', 'not supported']),
    }),
  ),
  tells: z.enum([
    'what was asked',
    'that they are mistaken',
    'that it is not known',
    'something else',
  ]),
});
type Verdicts = z.infer<typeof Verdicts>;

interface Checked {
  /** What is wrong with each sentence, or an empty text. */
  problems: string[];
  /** Whether the visitor learns what they asked, or that something they assume is not so. */
  isAnswer: boolean;
}
const ANSWERS = new Set<Verdicts['tells']>(['what was asked', 'that they are mistaken']);

/** An earlier question of the same chat. Without an answer when there was none, or when it is not true any more. */
export interface Exchange {
  question: string;
  answer: string | null;
}

export interface WriteRequest {
  /** The name of the site. */
  site: string;
  question: string;
  earlier: Exchange[];
  reading: Pick<Reading, 'found' | 'most'>;
  /** Whether this is all that the site says. */
  isAll: boolean;
}
/** A sentence of the first answer, and what is wrong with it. */
interface Rejected extends Sentence {
  problem: string;
}

/** An answer, and what the site says around it. */
interface CheckRequest {
  evidence: string;
  sentences: Sentence[];
}

export interface Models {
  write: (request: WriteRequest, rejected: Rejected[]) => Promise<Reply<Written>>;
  check: (request: WriteRequest, answer: CheckRequest) => Promise<Reply<Checked>>;
}
/** One model writes. Another one, which may be smaller, checks. */
export interface ModelPair {
  writer: ChatModel;
  judge: ChatModel;
}

export function createModels({ writer, judge }: ModelPair, means: Means): Models {
  return {
    write: async (request, rejected) =>
      askWithin(
        { ...means, model: writer },
        writeAsk(
          request,
          rejected.map((one) => ({
            ...numbered(one),
            problem: one.problem.slice(0, MAX_PROBLEM),
          })),
        ),
      ),
    async check(request, { evidence, sentences }) {
      const ask = checkAsk(
        request,
        evidence,
        sentences.map((one) => numbered(one)),
      );
      const reply = await askWithin({ ...means, model: judge }, ask);
      if (!reply.ok) {
        return reply;
      }
      const problems = sentences.map((_, index) => problemOf(index + 1, reply.value));
      return { ...reply, value: { problems, isAnswer: ANSWERS.has(reply.value.tells) } };
    },
  };
}

/** As the models read it. A text that is shown word for word can come from many more paragraphs. */
function numbered({ text, from }: Sentence): WrittenSentence {
  return { text, from: from.slice(0, MOST_NAMED).map(({ number }) => number) };
}

function writeAsk(
  { question, earlier, reading, isAll }: WriteRequest,
  rejected: (WrittenSentence & { problem: string })[],
): Ask<Written> {
  const prompt = [
    ...(earlier.length > 0 ? [tagged('earlier', JSON.stringify(earlier))] : []),
    tagged('question', question),
    ...(rejected.length > 0 ? [tagged('rejected', JSON.stringify(rejected)), AGAIN] : []),
  ];
  return {
    system: WRITER,
    reading: reading.found,
    prompt: prompt.join('\n'),
    schema: Written,
    maxOut: MAX_WRITTEN_TOKENS,
    keepReading: isAll,
  };
}

function tagged(name: string, text: string): string {
  return `<${name}>\n${asData(text)}\n</${name}>`;
}

function checkAsk(
  { site, question, earlier }: WriteRequest,
  evidence: string,
  sentences: WrittenSentence[],
): Ask<Verdicts> {
  const answer = sentences.map((sentence, index) => ({ sentence: index + 1, ...sentence }));
  return {
    system: CHECKER,
    reading: evidence,
    prompt: asData(JSON.stringify({ site, earlier, question, answer })),
    schema: Verdicts,
    maxOut: MAX_VERDICT_TOKENS,
    keepReading: false,
  };
}

/** Whatever is not clearly supported is not. */
function problemOf(number: number, { sentences }: Verdicts): string {
  const verdicts = sentences.filter(({ sentence }) => sentence === number);
  const against = verdicts.find(({ verdict }) => verdict !== 'supported');
  if (verdicts.length > 0 && !against) {
    return '';
  }
  const why = against?.problem.trim() ?? '';
  return why === '' ? 'The sections do not say this.' : why;
}

export function isTooLong(sentences: Sentence[]): boolean {
  return (
    sentences.length > MAX_SENTENCES ||
    sentences.some(({ text, isExact }) => !isExact && text.length > MAX_SENTENCE)
  );
}

/** What an answer can cost at most: it is written and checked in every round, each time with all tries. */
export function highestCostOf({ writer, judge }: ModelPair, request: WriteRequest): number {
  // Each one can give way to a text that is shown word for word.
  const longest = {
    text: 'x'.repeat(MAX_TEXT.exact),
    from: Array.from({ length: MOST_NAMED }, (_, index) => index),
    problem: 'x'.repeat(MAX_PROBLEM),
  };
  const sentences = Array.from({ length: MAX_SENTENCES }, () => longest);
  const once =
    writer.highestCost(writeAsk(request, sentences)) +
    judge.highestCost(checkAsk(request, request.reading.most, sentences));
  return ROUNDS * TRIES * once;
}
