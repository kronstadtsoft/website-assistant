import type { Exchange } from '../answer/model-tasks.ts';
import type { Act } from '../audit/audit.ts';
import type { PublishedText, RevisionRef } from '../knowledge/text-store.ts';
import type { Cursor, Page } from '../shared/page.ts';
import type { Locale, Outcome, Reason } from '../shared/values.ts';
import type { Site } from '../site/site-store.ts';
import type { Conversation, DecisionRecord, SourceLink, Turn } from './turn.ts';
import type { TurnView } from './turn-view.ts';

/** A chat that is longer than this goes on in a new one, so that one chat always fits in memory. */
export const MAX_TURNS = 200;
/** How many of the last questions the model reads with a new one, so that "And on Sunday?" makes sense. */
export const EARLIER = 2;
/**
 * A question that nobody finished in this time was interrupted: it failed, and can be sent again. It is longer than
 * `ANSWER_TIME`, and what is left is for saving the answer.
 */
export const INTERRUPTED_AFTER = 90_000;

/** How a visitor is known: by the token of their chat, on the site that opened it. */
export interface Visitor {
  site: string;
  tokenHash: string;
}

export interface NewTurn {
  id: string;
  /** New for every try. Whoever began last owns the turn, and only they can finish it. */
  attempt: string;
  question: string;
  now: number;
}

/** An earlier question of the chat, with every text that its answer came from, also through the answers before it. */
export interface EarlierAnswer extends Exchange {
  behind: RevisionRef[];
}

export type Begun =
  /** Everything that the answer needs, as it was at that moment. The last questions come oldest first. */
  | {
      state: 'new';
      conversation: Conversation;
      site: Site;
      earlier: EarlierAnswer[];
      texts: PublishedText[];
    }
  /** Another question of this chat is at work, or this one. After `INTERRUPTED_AFTER` it counts as failed. */
  | { state: 'busy' }
  /** No such chat, a site that is off, a chat that is full, or an identifier that another question has. */
  | { state: 'closed' }
  | { state: 'done'; turn: Turn };

export interface Finish {
  conversation: string;
  turn: string;
  attempt: string;
  answer: string | null;
  outcome: Outcome;
  sources: SourceLink[];
  behind: RevisionRef[];
  record: DecisionRecord;
  at: number;
  /** When the chat is deleted, now that something was said again. It never moves to an earlier day. */
  expiresAt: number;
}

export interface TurnFilter {
  site: string;
  /** Only the questions of this chat. */
  conversation?: string | undefined;
  outcome?: Outcome | undefined;
  /** Any of these. */
  reasons?: readonly Reason[] | undefined;
  locale?: Locale | undefined;
  text?: string | undefined;
  /** From this moment on. */
  from?: number | undefined;
  /** Before this moment. */
  until?: number | undefined;
  /** The place after which the page begins. */
  after?: Cursor | undefined;
}
/** A question in the list, without the long record behind it. */
export interface ListedTurn
  extends Pick<
    Turn,
    'id' | 'conversation' | 'question' | 'answer' | 'outcome' | 'helpful' | 'startedAt'
  > {
  locale: Locale;
  reason: Reason | null;
}

export interface StoredChat {
  conversation: Conversation;
  turns: Turn[];
}

export interface ChatStore {
  /** False when the site is off. */
  open: (conversation: Conversation, tokenHash: string) => Promise<boolean>;
  /** What the visitor reads again: every question that was answered. Null when the chat was deleted or is past its date. */
  ofVisitor: (
    visitor: Visitor,
    now: number,
  ) => Promise<{ locale: Locale; turns: TurnView[] } | null>;
  /** The same turn can be sent twice. Only the first one does any work. */
  begin: (visitor: Visitor, turn: NewTurn) => Promise<Begun>;
  /**
   * Returns what is stored now, or null when the chat is gone. Another try may own the turn: then nothing of this one
   * is stored. When the site or a text behind the answer is not public any more, `withdrawn` is stored instead.
   */
  finish: (finish: Finish) => Promise<Turn | null>;
  /** Null takes the opinion back. False when there is no such question, or when it is still at work. */
  rate: (
    visitor: Visitor,
    opinion: { turn: string; helpful: boolean | null; now: number },
  ) => Promise<boolean>;
  /** Deletes the chat of this visitor if nobody has asked anything in it. False when it is still there, or was not. */
  removeEmpty: (visitor: Visitor) => Promise<boolean>;
  /** Which chat this visitor has, also when it is past its date. */
  idOf: (visitor: Visitor) => Promise<string | null>;
  /** Deletes the chat of this visitor, if it is still there. */
  removeOwn: (visitor: Visitor) => Promise<void>;

  /** Null when the chat was deleted or is past its date. */
  read: (conversation: string, now: number) => Promise<StoredChat | null>;
  /** The newest question first. */
  list: (filter: TurnFilter, page: { limit: number; now: number }) => Promise<Page<ListedTurn>>;
  /** The same list, for somebody who takes it with them. It is written down that they did. */
  export: (
    act: Act,
    filter: TurnFilter,
    page: { limit: number; now: number },
  ) => Promise<Page<ListedTurn>>;
  /** Whoever deletes a chat notes it in `Deletions` before. */
  remove: (act: Act, conversation: string) => Promise<void>;
  /** Deletes chats past their date, and ends questions that were interrupted. Returns how many chats. */
  expire: (now: number) => Promise<number>;
}

/** What is stored in place of an answer that must not be seen any more. */
export function withdrawn(finish: Finish): Finish {
  const record = { ...finish.record, reason: 'withdrawn' as const };
  return { ...finish, answer: null, outcome: 'fallback', sources: [], behind: [], record };
}
