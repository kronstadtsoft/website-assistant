import type { TurnView } from '@website-assistant/core';
import { ConnectionError, problemOf } from './problem.ts';
import type { Question, Requests } from './requests.ts';

const MAX_RETRIES = 8;
const LOOKS = 5;
const PAUSE_MS = 2500;

interface Sent {
  token: string;
  question: Question;
  signal: AbortSignal;
}

/**
 * Sends a question until it has its answer. "Busy" means that another request is still writing this answer,
 * for example the one from before the page was loaded again. Then it waits for that one.
 */
export async function answerTo(requests: Requests, sent: Sent): Promise<TurnView> {
  for (let retries = 0; ; retries += 1) {
    try {
      return await requests.ask(sent.token, sent.question, sent.signal);
    } catch (error) {
      if (problemOf(error) !== 'busy' || retries === MAX_RETRIES) {
        throw error;
      }
    }
    const answer = await answerOfOther(requests, sent);
    if (answer) {
      return answer;
    }
  }
}

async function answerOfOther(
  requests: Requests,
  { token, question, signal }: Sent,
): Promise<TurnView | null> {
  for (let look = 0; look < LOOKS; look += 1) {
    await pause(PAUSE_MS, signal);
    const turns = await historyOf(requests, token, signal);
    const answer = turns.find(({ id }) => id === question.id);
    if (answer) {
      return answer;
    }
  }
  return null;
}

/** The conversation was there a moment ago. */
async function historyOf(
  requests: Requests,
  token: string,
  signal: AbortSignal,
): Promise<TurnView[]> {
  try {
    return await requests.history(token, signal);
  } catch (error) {
    throw problemOf(error) === 'closed' ? new ConnectionError('deleted') : error;
  }
}

async function pause(ms: number, signal: AbortSignal): Promise<void> {
  if (!signal.aborted) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(end, ms);
      function end(): void {
        clearTimeout(timer);
        signal.removeEventListener('abort', end);
        resolve();
      }
      signal.addEventListener('abort', end);
    });
  }
  if (signal.aborted) {
    throw new ConnectionError('cancelled');
  }
}
