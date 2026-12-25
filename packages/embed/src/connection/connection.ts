// Everything the chat page asks of the server. It hides the tokens, the second tries,
// and that one long chat can be several conversations on the server.
import type { Locale, PublicSite, TurnView } from '@website-assistant/core';
import { isText } from '../checks.ts';
import type { TabStorage } from '../storage.ts';
import { answerTo } from './answer-to.ts';
import { ConnectionError, problemOf } from './problem.ts';
import type { Question, Requests } from './requests.ts';

/** The conversation on the screen, or the ones from before "New conversation". */
export type Which = 'current' | 'previous';

export interface History {
  turns: TurnView[];
  /** The conversation is over on the server. A question that was on its way there went with it. */
  isOver: boolean;
}

/** Every promise here can fail with a `ConnectionError`. */
export interface Connection {
  site: () => Promise<PublicSite>;
  /** What was said so far in this tab. A conversation that is over on the server is forgotten here too. */
  history: () => Promise<History>;
  /** The same question can be sent again after a failure: the server answers it once. */
  ask: (question: Question, locale: Locale, signal: AbortSignal) => Promise<TurnView>;
  rate: (turn: string, helpful: boolean | null) => Promise<void>;
  /** The current conversation becomes a previous one. It stays on the server until its date, or until `remove`. */
  startOver: () => void;
  /** Whether the server holds something that can be deleted from here. */
  has: (which: Which) => boolean;
  remove: (which: Which) => Promise<void>;
}

interface Tokens {
  /** The last one is in use. */
  all: () => string[];
  keep: (tokens: string[]) => void;
}

export function connect(site: string, requests: Requests, storage: TabStorage): Connection {
  const current = tokensIn(storage, `tokens:${site}`);
  const previous = tokensIn(storage, `before:${site}`);
  const tokensOf = { current, previous };

  async function open(locale: Locale, signal: AbortSignal): Promise<string> {
    const token = await requests.open(locale, signal);
    current.keep([...current.all(), token]);
    return token;
  }

  return {
    site: requests.site,

    async history() {
      const turns: TurnView[] = [];
      const closed = new Set<string>();
      const asked = current.all();
      for (const token of asked) {
        const found = await unlessClosed(requests.history(token));
        if (found) {
          turns.push(...found);
        } else {
          closed.add(token);
        }
      }
      // In the meantime the visitor can have started over, or a question can have opened a new conversation.
      current.keep(current.all().filter((token) => !closed.has(token)));
      return { turns, isOver: closed.has(asked.at(-1) ?? '') };
    },

    async ask(question, locale, signal) {
      const token = current.all().at(-1) ?? (await open(locale, signal));
      const answer = await unlessClosed(answerTo(requests, { token, question, signal }));
      if (answer) {
        return answer;
      }
      // The conversation has expired in the meantime, or it is full. It did not take this question.
      const next = await open(locale, signal);
      return answerTo(requests, { token: next, question, signal });
    },

    async rate(turn, helpful) {
      for (const token of current.all().toReversed()) {
        if ((await unlessClosed(requests.rate(token, turn, helpful))) !== null) {
          return;
        }
      }
      throw new ConnectionError('closed');
    },

    startOver() {
      previous.keep([...previous.all(), ...current.all()]);
      current.keep([]);
    },
    has: (which) => tokensOf[which].all().length > 0,
    async remove(which) {
      const { all, keep } = tokensOf[which];
      for (const token of all()) {
        await requests.remove(token);
        keep(all().filter((one) => one !== token));
      }
    },
  };
}

/** Null when the server does not have this conversation any more. */
async function unlessClosed<T>(reply: Promise<T>): Promise<T | null> {
  try {
    return await reply;
  } catch (error) {
    if (problemOf(error) === 'closed') {
      return null;
    }
    throw error;
  }
}

function tokensIn(storage: TabStorage, key: string): Tokens {
  return {
    all: () => storage.list(key, isText),
    keep: (tokens) => storage.keepList(key, tokens),
  };
}
