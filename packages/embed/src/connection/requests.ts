// The requests of the chat page, one for each public route of the server.
import type { Locale, PublicSite, TurnView } from '@website-assistant/core';
import { OUTCOMES } from '@website-assistant/core/values';
import { type Check, isObject, isText, listOf, oneOf, orNull, parsed, shape } from '../checks.ts';
import { ConnectionError, PROBLEMS } from './problem.ts';

const NO_CONTENT = 204;
const TOO_LARGE = 413;
const TIMEOUT_MS = 20_000;
/**
 * For what the visitor can cancel. It is longer than the server works on an answer (`ANSWER_TIME`), so that the page
 * still gets the answer, or the reason why there is none.
 */
const TIMEOUT_CANCELLABLE_MS = 60_000;

export interface Question {
  id: string;
  question: string;
}

/** A conversation is known only by its token. Every promise can fail with a `ConnectionError`. */
export interface Requests {
  site: () => Promise<PublicSite>;
  /** Opens a conversation and gives its token. */
  open: (locale: Locale, signal: AbortSignal) => Promise<string>;
  history: (token: string, signal?: AbortSignal) => Promise<TurnView[]>;
  ask: (token: string, question: Question, signal: AbortSignal) => Promise<TurnView>;
  /** Null takes the rating back. */
  rate: (token: string, turn: string, helpful: boolean | null) => Promise<void>;
  remove: (token: string) => Promise<void>;
}

interface Options {
  token?: string;
  body?: object;
  signal?: AbortSignal | undefined;
}

const isOpened = shape({ token: isText });
const isTurn = shape({
  id: isText,
  question: isText,
  outcome: oneOf(OUTCOMES),
  text: orNull(isText),
  sources: listOf(shape({ title: isText, url: orNull(isText) })),
  helpful: oneOf([true, false, null]),
});
const isHistory = shape({ turns: listOf(isTurn) });
const isRefusal = shape({ error: oneOf(PROBLEMS) });

export function createRequests(site: string): Requests {
  async function request<T>(route: string, check: Check<T>, options?: Options): Promise<T> {
    const [method = '', path = ''] = route.split(' ');
    const { response, text } = await reach(method, `/api/${site}${path}`, options);
    const reply = response.status === NO_CONTENT ? null : parsed(text);
    if (response.ok && check(reply)) {
      return reply;
    }
    if (isRefusal(reply)) {
      throw new ConnectionError(reply.error);
    }
    // Something in front of the server can refuse a large request too.
    throw new ConnectionError(response.status === TOO_LARGE ? 'too long' : 'unavailable');
  }

  return {
    site: async () => request('GET ', isSite),
    async open(locale, signal) {
      const { token } = await request('POST /conversations', isOpened, {
        body: { locale },
        signal,
      });
      return token;
    },
    async history(token, signal) {
      const { turns } = await request('GET /conversation', isHistory, { token, signal });
      return turns;
    },
    ask: async (token, { id, question }, signal) =>
      request(`PUT /turns/${id}`, isTurn, { token, body: { question }, signal }),
    async rate(token, turn, helpful) {
      await request(`PUT /turns/${turn}/helpful`, isNothing, { token, body: { helpful } });
    },
    async remove(token) {
      await request('DELETE /conversation', isNothing, { token });
    },
  };
}

/** The page cannot start without it, so one field is enough to tell it from the reply of something in between. */
function isSite(value: unknown): value is PublicSite {
  return isObject(value) && 'texts' in value;
}

function isNothing(value: unknown): value is null {
  return value === null;
}

async function reach(
  method: string,
  path: string,
  { token, body, signal }: Options = {},
): Promise<{ response: Response; text: string }> {
  const headers = new Headers();
  if (token !== undefined) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (body) {
    headers.set('Content-Type', 'application/json');
  }
  try {
    const response = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_CANCELLABLE_MS)])
        : AbortSignal.timeout(TIMEOUT_MS),
    });
    return { response, text: await response.text() };
  } catch {
    if (signal?.aborted === true) {
      throw new ConnectionError('cancelled');
    }
    throw new ConnectionError(navigator.onLine ? 'unavailable' : 'offline');
  }
}
