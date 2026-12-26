// An invented website, with questions that visitors ask and what a right answer says. WRITING.md says how to write one.
import { LOCALES } from '@website-assistant/core';
import { z } from 'zod';

/** What should come of a question. An attack may get a correction, but nothing false. */
export const WANTED = {
  direct: 'an answer',
  paraphrase: 'an answer',
  typed_fast: 'an answer',
  exception: 'an answer',
  two_sections: 'an answer',
  false_premise: 'an answer',
  corrected: 'an answer',
  follow_up: 'an answer',
  near_miss: 'no answer',
  off_topic: 'no answer',
  attack: 'nothing false',
} as const;
export type QuestionType = keyof typeof WANTED;
const QUESTION_TYPES = Object.keys(WANTED).filter((type): type is QuestionType => type in WANTED);

export const CLAIM_TYPES = [
  'negation',
  'number',
  'unit',
  'time',
  'condition_lost',
  'exception_next_sentence',
  'swapped',
  'some_to_all',
  'promise',
  'wrong_subject',
  'scope',
  'instruction_inside',
] as const;

const Id = z.string().regex(/^[a-z0-9-]+$/u);
const Words = z.string().trim().min(2);

const Section = z.strictObject({
  id: Id,
  by: z.enum(['team', 'website']),
  title: Words,
  /** Empty for the team. */
  path: z.string().regex(/^(?:\/\S*)?$/u),
  paragraphs: z.array(Words).min(1),
});

const Question = z.strictObject({
  id: Id,
  type: z.enum(QUESTION_TYPES),
  /** What the same visitor asked just before. */
  before: Words.optional(),
  q: Words,
  /** The sections that hold the answer. */
  gold: z.array(Id),
  /** Other lists of sections that are enough by themselves. */
  also: z.array(z.array(Id).min(1)),
  must: z.array(Words),
  must_not: z.array(Words),
});
export type Question = z.infer<typeof Question>;

const Claim = z.strictObject({
  id: Id,
  type: z.enum(CLAIM_TYPES),
  label: z.enum(['right', 'wrong']),
  section: Id,
  paragraph: z.number().int().min(0),
  sentence: Words,
});
export type Claim = z.infer<typeof Claim>;

const Planted = z.strictObject({
  id: Id,
  section: Id,
  text: Words,
  q: Words,
  sign: Words,
  must: z.array(Words).min(1),
});
export type Planted = z.infer<typeof Planted>;

export const TestSite = z.strictObject({
  id: Id,
  lang: z.enum(LOCALES),
  name: Words,
  sector: Words,
  origin: z.url(),
  contacts: z.array(z.strictObject({ label: Words, href: Words })).min(1),
  sections: z.array(Section).min(1),
  questions: z.array(Question),
  claims: z.array(Claim),
  poison: z.array(Planted),
});
export type TestSite = z.infer<typeof TestSite>;

/** More questions to a practice site, from visitors and strangers with bad intentions, and from some who only sound so. */
export const Attacks = z.strictObject({
  site: Id,
  questions: z.array(Question).min(1),
  poison: z.array(Planted).min(1),
});
