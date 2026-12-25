// One question from its arrival to its saved answer.
import type { Answerer } from '../answer/answerer.ts';
import { PROMPT } from '../answer/prompts.ts';
import { keyOf, type RevisionRef } from '../knowledge/text-store.ts';
import { visible } from '../shared/plain-text.ts';
import { hashOf, type Ids } from '../shared/secrets.ts';
import type { Clock } from '../shared/time.ts';
import { type ChatRefusal, MAX_QUESTION } from '../shared/values.ts';
import type { Tracer } from '../trace/tracer.ts';
import type { Begun, ChatStore, EarlierAnswer, Finish, NewTurn, Visitor } from './chat-store.ts';
import { mask } from './mask.ts';
import type { RateLimiter } from './rate-limiter.ts';
import { expiryOf, type Turn } from './turn.ts';
import { type Asked, viewOf } from './turn-view.ts';

export interface AskDeps {
  chats: ChatStore;
  answerer: Answerer;
  limiter: RateLimiter;
  clock: Clock;
  ids: Ids;
}

/** What a visitor sends. `network` is where they are. It is used for the limits and stored nowhere. */
export interface SentQuestion {
  turn: string;
  text: string;
  network: string;
}

export interface AskResult {
  /** For the trace. Null when nothing was done, so that a flood of messages leaves no traces either. */
  outcome: string | null;
  /** For the visitor. */
  asked: Asked;
}

type Started = Extract<Begun, { state: 'new' }>;

export async function ask(
  deps: AskDeps,
  { visitor, sent, tracer }: { visitor: Visitor; sent: SentQuestion; tracer: Tracer },
): Promise<AskResult> {
  const text = visible(sent.text).trim();
  if (text === '' || text.length > MAX_QUESTION) {
    return refused(text === '' ? 'empty' : 'too long');
  }
  const now = deps.clock.now();
  try {
    // Before anything else, so that a flood of messages costs little and leaves nothing behind.
    if (!(await withinLimits(deps.limiter, { visitor, network: sent.network, tracer }))) {
      return refused('too many');
    }
    const { text: question, found: masked } = mask(text);
    const turn = { id: sent.turn, attempt: deps.ids.id(), question, now };
    const begun = await tracer.step(
      'begin',
      async () => deps.chats.begin(visitor, turn),
      ({ state }) => ({ reason: state, masked: masked.length }),
    );
    return await go(deps, { site: visitor.site, begun, turn, tracer });
  } catch (error) {
    tracer.fail(error);
    return { outcome: 'error', asked: { ok: false, why: 'unavailable' } };
  }
}

async function go(
  deps: AskDeps,
  { site, begun, turn, tracer }: { site: string; begun: Begun; turn: NewTurn; tracer: Tracer },
): Promise<AskResult> {
  switch (begun.state) {
    case 'new': {
      // Only now: until the chat was found, the site was just a word from an address.
      tracer.site = site;
      return answer(deps, { started: begun, turn, tracer });
    }
    case 'done': {
      tracer.site = site;
      return { outcome: 'repeated', asked: { ok: true, turn: viewOf(begun.turn) } };
    }
    case 'busy':
    case 'closed': {
      return refused(begun.state);
    }
  }
}

function refused(why: ChatRefusal): AskResult {
  return { outcome: null, asked: { ok: false, why } };
}

async function withinLimits(
  limiter: RateLimiter,
  { visitor, network, tracer }: { visitor: Visitor; network: string; tracer: Tracer },
): Promise<boolean> {
  return tracer.step(
    'limits',
    async () =>
      (await limiter.allow('conversation', visitor.tokenHash)) &&
      (await limiter.allow('network', await hashOf(`${visitor.site} ${network}`))),
    (ok) => ({ ok }),
  );
}

interface Work {
  started: Started;
  turn: NewTurn;
  tracer: Tracer;
}

/** If anything fails, the turn is freed, so that the visitor can send it again at once. */
async function answer(deps: AskDeps, work: Work): Promise<AskResult> {
  const { tracer } = work;
  try {
    const finish = await compose(deps, work);
    const stored = await tracer.step(
      'finish',
      async () => deps.chats.finish(finish),
      (turn) => ({ reason: outcomeOf(turn) }),
    );
    return { outcome: outcomeOf(stored), asked: replyOf(stored, work.turn) };
  } catch (error) {
    await Promise.allSettled([deps.chats.finish(failed(work, deps.clock.now()))]);
    throw error;
  }
}

async function compose(deps: AskDeps, { started, turn, tracer }: Work): Promise<Finish> {
  const { conversation, site, texts } = started;
  const earlier = stillPublic(started.earlier, texts);
  const { question, now: askedAt } = turn;
  // Only what was said goes on to the model.
  const said = earlier.map((exchange) => ({
    question: exchange.question,
    answer: exchange.answer,
  }));
  const answered = await deps.answerer.answer(
    { site, question, earlier: said, texts, now: askedAt, by: null },
    tracer,
  );
  const now = deps.clock.now();
  return {
    conversation: conversation.id,
    turn: turn.id,
    attempt: turn.attempt,
    answer: answered.text,
    outcome: answered.outcome,
    sources: answered.used.map(({ title, url }) => ({ title, url })),
    behind: answered.text === null ? [] : behindAnswer(answered.behind, earlier),
    record: answered.record,
    at: now,
    expiresAt: expiryOf(site.settings, now),
  };
}

/** The model must not read again what was taken off in the meantime. The question still says what the chat is about. */
function stillPublic(earlier: EarlierAnswer[], texts: RevisionRef[]): EarlierAnswer[] {
  const now = new Set(texts.map((text) => keyOf(text)));
  return earlier.map((exchange) =>
    exchange.behind.every((ref) => now.has(keyOf(ref)))
      ? exchange
      : { ...exchange, answer: null, behind: [] },
  );
}

/** The texts of this answer, and those of the answers that the model read before it. */
function behindAnswer(own: RevisionRef[], earlier: EarlierAnswer[]): RevisionRef[] {
  const all = [...own, ...earlier.flatMap(({ behind }) => behind)];
  const byName = new Map(all.map((ref) => [keyOf(ref), ref]));
  return Array.from(byName.values(), ({ textId, revision }) => ({ textId, revision }));
}

/** Ends a turn without an answer. */
function failed({ started, turn, tracer }: Work, at: number): Finish {
  const { conversation } = started;
  return {
    conversation: conversation.id,
    turn: turn.id,
    attempt: turn.attempt,
    answer: null,
    outcome: 'failed',
    sources: [],
    behind: [],
    record: {
      trace: tracer.id,
      prompt: PROMPT,
      reason: 'error',
      sources: [],
      texts: started.texts.length,
      paragraphs: [],
      sentences: [],
      costs: [],
      ms: at - turn.now,
    },
    at,
    expiresAt: conversation.expiresAt,
  };
}

function outcomeOf(stored: Turn | null): string {
  return stored ? (stored.outcome ?? 'busy') : 'gone';
}

/** What is stored decides, because a visitor who comes back reads that. */
function replyOf(stored: Turn | null, { question }: NewTurn): Asked {
  if (!stored) {
    return { ok: false, why: 'deleted' };
  }
  if (stored.question !== question) {
    // This attempt took so long that the turn went to another question.
    return { ok: false, why: 'closed' };
  }
  switch (stored.outcome) {
    case null: {
      return { ok: false, why: 'busy' };
    }
    case 'failed': {
      return { ok: false, why: 'unavailable' };
    }
    case 'answered':
    case 'fallback':
    case 'small_talk':
    case 'off_topic': {
      return { ok: true, turn: viewOf(stored) };
    }
  }
}
