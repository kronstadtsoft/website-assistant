// A chat without a page and without a server. The test decides when an answer comes.
import type { TurnView } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { vi } from 'vitest';
import { type Conversation, createConversation } from '../src/chat/conversation.ts';
import type { Screen } from '../src/chat/screen.ts';
import type { Connection, History, Which } from '../src/connection/connection.ts';
import { ConnectionError, type Problem } from '../src/connection/problem.ts';
import { openTabStorage } from '../src/storage.ts';
import { SITE, TURN } from './browser.ts';

interface Asked {
  id: string;
  question: string;
  answer: (changes?: Partial<TurnView>) => Promise<void>;
  fail: (problem: Problem) => Promise<void>;
}

export interface TestChat {
  conversation: Conversation;
  /** Every request with a question, from the first. */
  asked: Asked[];
  /** What the screen was told to do, in order. */
  moves: string[];
  /** What the visitor has done with the list in the meantime. */
  visitor: { isFollowing: boolean; isInView: boolean; scrolls: () => void };
  /** What the server still holds. */
  held: Record<Which, boolean>;
  /** Its turns are the answered ones, by when it was asked. One that it has answered keeps its place. */
  server: { isDown: boolean; turns: TurnView[] };
  /** Every rating that reached the server. */
  ratings: (boolean | null)[];
}

/** Lets everything run that waits only for a promise. */
export async function settled(): Promise<void> {
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

export function openChat(turns: TurnView[] = [], { isOver = false } = {}): TestChat {
  const history: History = { turns, isOver };
  const asked: Asked[] = [];
  const held = { current: turns.length > 0, previous: false };
  const server = { isDown: false, turns: [...turns] };
  const ratings: (boolean | null)[] = [];
  const { screen, moves, visitor } = createTestScreen();

  async function answerOrFail(): Promise<void> {
    if (server.isDown) {
      throw new ConnectionError('unavailable');
    }
  }

  const connection: Connection = {
    site: async () => SITE,
    async history() {
      await answerOrFail();
      return { turns: [...server.turns], isOver };
    },
    async ask({ id, question }, _locale, signal) {
      held.current = true;
      return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => {
          reject(new ConnectionError('cancelled'));
        });
        asked.push({
          id,
          question,
          async answer(changes) {
            const turn = { ...TURN, id, question, ...changes };
            if (!server.turns.some((one) => one.id === id)) {
              server.turns.push(turn);
            }
            resolve(turn);
            await settled();
          },
          async fail(problem) {
            reject(new ConnectionError(problem));
            await settled();
          },
        });
      });
    },
    async rate(_turn, helpful) {
      await answerOrFail();
      ratings.push(helpful);
    },
    startOver() {
      held.previous ||= held.current;
      held.current = false;
    },
    has: (which) => held[which],
    async remove(which) {
      await answerOrFail();
      held[which] = false;
    },
  };
  const conversation = createConversation({
    site: SITE,
    locale: 'ro',
    history,
    connection,
    storage: openTabStorage(),
    screen,
  });
  conversation.start();
  return { conversation, asked, moves, visitor, held, server, ratings };
}

/** What stands on the page: every question with the text of its answer, or with its problem. */
export function shown({ conversation }: TestChat): [string, string | null][] {
  const { turns } = conversation.state();
  return turns.map(({ question, answer, problem }) => [question, answer?.text ?? problem]);
}

export function last<T>(items: T[]): T {
  return must(items.at(-1));
}

function createTestScreen(): Pick<TestChat, 'moves' | 'visitor'> & { screen: Screen } {
  const moves: string[] = [];
  const visitor = { isFollowing: true, isInView: false, scrolls: vi.fn<() => void>() };

  function note(move: string): () => void {
    return () => {
      moves.push(move);
    };
  }

  const screen: Screen = {
    start(scrolled) {
      visitor.scrolls.mockImplementation(scrolled);
    },
    focus: note('focus'),
    focusMenu: note('focus menu'),
    recoverFocus: note('recover focus'),
    pressed: note('pressed'),
    leave: note('leave'),
    follow: note('follow'),
    isFollowing: () => visitor.isFollowing,
    isInView: () => visitor.isInView,
    show: note('show'),
  };
  return { screen, moves, visitor };
}
