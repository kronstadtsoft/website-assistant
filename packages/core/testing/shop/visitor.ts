// A visitor of the test shop, with a model that a test can replace.

import type { AnswererParts } from '../../src/answer/answerer.ts';
import { clerk, type Prompted } from '../../src/answer/demo-model.ts';
import { CHECKER } from '../../src/answer/prompts.ts';
import type { WrittenSentence } from '../../src/answer/sentences.ts';
import { type Caller, type Chat, type ChatDeps, createChat } from '../../src/chat/chat.ts';
import type { DecisionRecord, Turn } from '../../src/chat/turn.ts';
import type { Asked } from '../../src/chat/turn-view.ts';
import { must } from '../../src/shared/must.ts';
import type { Trace } from '../../src/trace/trace.ts';
import { answererWith, type RecordedModel, recordedModel } from '../index.ts';
import { openShop, type Shop, SITE } from './shop.ts';

export const HOURS = 'Suntem deschiși de luni până vineri între 9:00 și 18:00.';
const BODY = `${HOURS}\n\nSâmbăta este deschis doar cu programare, între 10:00 și 14:00.`;
export const WHEN = 'Când sunteți deschiși vineri?';

type Parts = Pick<Visitor, 'shop' | 'deps' | 'model' | 'traces' | 'token'>;

export class Visitor {
  readonly shop: Shop;
  readonly deps: ChatDeps;
  readonly model: RecordedModel;
  readonly traces: Trace[];
  readonly token: string;
  readonly chat: Chat;
  readonly caller: Caller;

  constructor(parts: Parts) {
    this.shop = parts.shop;
    this.deps = parts.deps;
    this.model = parts.model;
    this.traces = parts.traces;
    this.token = parts.token;
    this.chat = createChat(parts.deps);
    this.caller = { site: SITE, token: parts.token };
  }

  /** `changes` replaces parts of the chat for this question. */
  async ask(text: string, turn = 't', { answering, ...changes }: Changes = {}): Promise<Asked> {
    const answerer = answering && answererWith(this.model, this.shop.parts, answering);
    const chat = createChat({ ...this.deps, ...(answerer && { answerer }), ...changes });
    return chat.ask(this.caller, { turn, text, network: '192.0.2.1' });
  }

  /** What is stored of the chat. */
  async turns(): Promise<Turn[]> {
    const { database, clock } = this.shop.parts;
    const now = clock.now();
    const { entries } = await database.chats.list({ site: SITE }, { limit: 1, now });
    const chat = entries[0] && (await database.chats.read(entries[0].conversation, now));
    return chat?.turns ?? [];
  }

  /** Why the first answer came out as it did. */
  async record(): Promise<DecisionRecord> {
    const [turn] = await this.turns();
    return must(must(turn).record);
  }
}

/** Other parts for the chat, and for what answers in it. */
type Changes = Partial<ChatDeps> & { answering?: Partial<AnswererParts> };

/** A visitor of a new shop, whose text says when it is open. */
export async function visit(
  reply: (asked: Prompted) => unknown = clerk,
  changes: Changes = {},
): Promise<Visitor> {
  return enter(await openShop(BODY), reply, changes);
}

export async function enter(
  shop: Shop,
  reply: (asked: Prompted) => unknown = clerk,
  { answering, ...changes }: Changes = {},
): Promise<Visitor> {
  const { database, clock, ids } = shop.parts;
  const traces: Trace[] = [];
  const model = recordedModel(reply);
  const deps: ChatDeps = {
    ...database,
    deletions: shop.deletions,
    answerer: answererWith(model, shop.parts, answering),
    limiter: { allow: async () => true },
    clock,
    ids,
    trace(trace) {
      traces.push(trace);
    },
    ...changes,
  };
  const opened = await createChat(deps).open(SITE, 'ro', 'network');
  if (!opened.ok) {
    throw new Error(opened.why);
  }
  return new Visitor({ shop, deps, model, traces, token: opened.token });
}

/**
 * A model that writes exactly these answers, one for each time that it is asked, and the last one from then on.
 * `passes` says what the second model thinks of a sentence.
 */
export function scripted(
  answers: WrittenSentence[][],
  passes: (sentence: string) => boolean = () => true,
): (asked: Prompted) => unknown {
  const left = [...answers];
  let sentences: WrittenSentence[] = [];
  return ({ system }: Prompted): unknown => {
    if (system !== CHECKER) {
      sentences = left.shift() ?? sentences;
      return { kind: 'answer', sentences };
    }
    return {
      sentences: sentences.map(({ text }, index) => ({
        sentence: index + 1,
        problem: passes(text) ? '' : `Not ${text}`,
        verdict: passes(text) ? 'supported' : 'not supported',
      })),
      tells: 'what was asked',
    };
  };
}
