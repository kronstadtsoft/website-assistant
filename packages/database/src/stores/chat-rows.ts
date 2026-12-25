// Between the rows of a chat and what the rest of the product calls it.
import {
  type Conversation,
  DecisionRecord,
  type EarlierAnswer,
  type ListedTurn,
  LOCALES,
  type Locale,
  OUTCOMES,
  REASONS,
  SourceLink,
  type StoredChat,
  type Turn,
  type TurnView,
} from '@website-assistant/core';
import { z } from 'zod';
import type { Row } from '../row.ts';

/** Empty while the answer is being made. */
const Outcome = z.enum(OUTCOMES).nullable();
const Reason = z.enum(REASONS).nullable();
const Behind = z.array(z.strictObject({ textId: z.string(), revision: z.number() }));

export function localeOf(row: Row): Locale {
  return z.enum(LOCALES).parse(row.text('locale'));
}

export function conversationOf(row: Row): Conversation {
  return {
    id: row.text('id'),
    site: row.text('site'),
    locale: localeOf(row),
    startedAt: row.number('started_at'),
    expiresAt: row.number('expires_at'),
  };
}

export function turnOf(row: Row): Turn {
  return {
    id: row.text('id'),
    conversation: row.text('conversation'),
    question: row.text('question'),
    answer: row.textOrNull('answer'),
    outcome: Outcome.parse(row.textOrNull('outcome')),
    sources: row.json('sources', z.array(SourceLink)),
    record: row.jsonOrNull('record', DecisionRecord),
    helpful: row.flagOrNull('helpful'),
    startedAt: row.number('started_at'),
  };
}

export function chatOf([conversation]: Row[], turns: Row[]): StoredChat | null {
  return conversation
    ? { conversation: conversationOf(conversation), turns: turns.map((row) => turnOf(row)) }
    : null;
}

/** What the visitor sees of it. Only for one that ended. */
export function viewOfRow(row: Row): TurnView {
  return {
    id: row.text('id'),
    question: row.text('question'),
    outcome: z.enum(OUTCOMES).parse(row.text('outcome')),
    text: row.textOrNull('answer'),
    sources: row.json('sources', z.array(SourceLink)),
    helpful: row.flagOrNull('helpful'),
  };
}

export function earlierOf(row: Row): EarlierAnswer {
  return {
    question: row.text('question'),
    answer: row.textOrNull('answer'),
    behind: row.json('behind', Behind),
  };
}

export function listedOf(row: Row): ListedTurn {
  return {
    id: row.text('id'),
    conversation: row.text('conversation'),
    locale: localeOf(row),
    question: row.text('question'),
    answer: row.textOrNull('answer'),
    outcome: Outcome.parse(row.textOrNull('outcome')),
    reason: Reason.parse(row.textOrNull('reason')),
    helpful: row.flagOrNull('helpful'),
    startedAt: row.number('started_at'),
  };
}
