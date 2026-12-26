// The few requests that the chat page makes. A visitor is known only by the token of their conversation.
import { type Caller, type Chat, type ChatRefusal, publicSite } from '@website-assistant/core';
import { type Context, Hono } from 'hono';
import { z } from 'zod';
import { changesOnlyFrom, noLargerThan } from '../shared/guards.ts';
import { valid } from '../shared/valid.ts';
import { FILES } from './pages.ts';

const MAX_BODY = 16_384;
const MAX_LOCALE = 20;
const CREATED = 201;
const EMPTY = 204;
/** Why there is no answer, and the status that says so. */
const STATUS = {
  empty: 400,
  'too long': 400,
  busy: 409,
  closed: 410,
  deleted: 410,
  'too many': 429,
  unavailable: 503,
} as const satisfies Record<ChatRefusal, number>;

const Opening = z.object({ locale: z.string().max(MAX_LOCALE).nullish() });
const Question = z.object({ question: z.string() });
/** The chat page makes the identifier, so that a turn that is sent twice is answered once. */
const OneTurn = z.object({ turn: z.uuid() });
const Rating = z.object({ helpful: z.boolean().nullable() });

export interface RequestDeps {
  chat: Chat;
  /** Where the visitor is, for the limits. Each platform has its own way to know it. */
  networkOf: (request: Request) => string;
  /** Work that goes on when the visitor leaves. It never fails. */
  after: (work: Promise<unknown>) => void;
}

export function createRequests(deps: RequestDeps): Hono {
  const { chat, networkOf } = deps;
  const requests = new Hono();
  requests.use(
    noLargerThan(MAX_BODY),
    changesOnlyFrom(({ url }) => new URL(url).origin),
  );

  requests.get('/:site', async (context) => {
    const site = await chat.site(context.req.param('site'));
    return site ? context.json(publicSite(site, FILES)) : refuseChat(context, 'closed');
  });

  requests.post('/:site/conversations', valid('json', Opening), async (context) => {
    const { locale = null } = context.req.valid('json');
    const network = networkOf(context.req.raw);
    const opened = await chat.open(context.req.param('site'), locale, network);
    return opened.ok
      ? context.json({ token: opened.token, locale: opened.locale }, CREATED)
      : refuseChat(context, opened.why);
  });

  requests.get('/:site/conversation', async (context) => {
    const caller = callerOf(context);
    const history = caller && (await chat.history(caller));
    return history ? context.json(history) : refuseChat(context, 'closed');
  });

  requests.delete('/:site/conversation', async (context) => {
    const caller = callerOf(context);
    if (caller) {
      await chat.forget(caller);
    }
    return context.body(null, EMPTY);
  });

  addTurns(requests, deps);
  return requests;
}

/** Asking, and saying whether the answer helped. */
function addTurns(requests: Hono, { chat, networkOf, after }: RequestDeps): void {
  requests.put(
    '/:site/turns/:turn',
    valid('param', OneTurn),
    valid('json', Question),
    async (context) => {
      const caller = callerOf(context);
      if (!caller) {
        return refuseChat(context, 'closed');
      }
      const { turn } = context.req.valid('param');
      const { question: text } = context.req.valid('json');
      const asking = chat.ask(caller, { turn, text, network: networkOf(context.req.raw) });
      // When the visitor leaves, the answer is there when they come back, and its real cost is noted.
      after(Promise.allSettled([asking]));
      const asked = await asking;
      return asked.ok ? context.json(asked.turn) : refuseChat(context, asked.why);
    },
  );

  requests.put(
    '/:site/turns/:turn/helpful',
    valid('param', OneTurn),
    valid('json', Rating),
    async (context) => {
      const caller = callerOf(context);
      const { turn } = context.req.valid('param');
      const { helpful } = context.req.valid('json');
      const isRated = caller !== null && (await chat.rate(caller, turn, helpful));
      return isRated ? context.body(null, EMPTY) : refuseChat(context, 'closed');
    },
  );
}

/** Null when nothing was sent that could be the token of a conversation. */
function callerOf({ req }: Context<object, '/:site'>): Caller | null {
  const found = /^Bearer (?<token>[0-9a-f]{64})$/u.exec(req.header('authorization') ?? '');
  const token = found?.groups?.['token'];
  return token === undefined ? null : { site: req.param('site'), token };
}

function refuseChat(context: Context, why: ChatRefusal): Response {
  return context.json({ error: why }, STATUS[why]);
}
