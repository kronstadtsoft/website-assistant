// A conversation, its questions, and why each answer came out as it did.
// What has a schema is stored as JSON and checked when it is read back.
import { z } from 'zod';
import { DAY } from '../shared/time.ts';
import { type Locale, type Outcome, REASONS, SENTENCE_CHECKS, SOURCES } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';

export interface Conversation {
  id: string;
  site: string;
  locale: Locale;
  startedAt: number;
  expiresAt: number;
}

export const SourceLink = z.strictObject({ title: z.string(), url: z.string().nullable() });
export type SourceLink = z.infer<typeof SourceLink>;

/** One sentence that the model wrote, and what the checks said about it. */
export const CheckedSentence = z.strictObject({
  text: z.string(),
  /** Its places in the `paragraphs` of the record. Empty when the model named none that it got. */
  from: z.array(z.number()),
  check: z.enum(SENTENCE_CHECKS),
  /** What is wrong with it, in the words that the writer got. Empty when it passed. */
  problem: z.string(),
});
export type CheckedSentence = z.infer<typeof CheckedSentence>;

/** A paragraph as it was when the answer was made. */
const NamedParagraph = z.strictObject({
  /** Null for the contacts in the settings. */
  textId: z.string().nullable(),
  /** The title and the headings above it. */
  about: z.string(),
  words: z.string(),
});

/** Tokens, by what they cost. */
export const Usage = z.strictObject({
  fresh: z.number(),
  cacheRead: z.number(),
  cacheWrite: z.number(),
  out: z.number(),
});
export type Usage = z.infer<typeof Usage>;

/** What a model did for an answer, and what that cost. */
export const ModelCost = z.strictObject({
  model: z.string(),
  calls: z.number(),
  usage: Usage,
  nanoUsd: z.number(),
});
export type ModelCost = z.infer<typeof ModelCost>;

/** Why this answer? Kept with the conversation and deleted with it. */
export const DecisionRecord = z.strictObject({
  trace: z.string(),
  prompt: z.string(),
  reason: z.enum(REASONS),
  /** The texts that the sentences name, and those closest to the question. */
  sources: z.array(
    z.strictObject({
      kind: z.enum(SOURCES),
      textId: z.string(),
      revision: z.number(),
      title: z.string(),
    }),
  ),
  /** How many texts the model could read. */
  texts: z.number(),
  /** Those that the sentences come from. */
  paragraphs: z.array(NamedParagraph),
  /** As they were written last. The visitor has read them if the reason is "shown". */
  sentences: z.array(CheckedSentence),
  /** One entry for each model. */
  costs: z.array(ModelCost),
  ms: z.number(),
});
export type DecisionRecord = z.infer<typeof DecisionRecord>;

/** One question and what came of it. */
export interface Turn {
  id: string;
  conversation: string;
  question: string;
  answer: string | null;
  /** Null while the answer is being made. */
  outcome: Outcome | null;
  sources: SourceLink[];
  record: DecisionRecord | null;
  /** What the visitor said about the answer. */
  helpful: boolean | null;
  startedAt: number;
}

/** When a chat is deleted. Every new question starts the time again. */
export function expiryOf(
  { retentionDays }: Pick<SiteSettings, 'retentionDays'>,
  now: number,
): number {
  return now + retentionDays * DAY;
}
