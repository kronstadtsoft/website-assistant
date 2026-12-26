// Sends the questions, one at a time.
import type { PublicSite } from '@website-assistant/core';
import type { Connection } from '../connection/connection.ts';
import { problemOf } from '../connection/problem.ts';
import { answeredTurn, type ChatStore, type ChatTurn, isBeingAnswered } from './chat-store.ts';
import { languageOf, textOf } from './language.ts';
import { createPlacing } from './placing.ts';
import type { Screen } from './screen.ts';

export interface Asking {
  /** False when it did nothing: with an empty or too long question, or while the chat is busy. */
  ask: (text: string) => boolean;
  /** Asks what is written in the field. */
  send: () => boolean;
  /** Asks again. The question moves to where the server has it then. */
  retry: (turn: ChatTurn) => void;
  cancel: () => void;
  /** Sends again what was cut off when the page was left. */
  resume: () => Promise<void>;
}

export interface AskingDeps {
  site: PublicSite;
  connection: Pick<Connection, 'ask' | 'history'>;
  screen: Pick<Screen, 'leave' | 'follow' | 'isFollowing' | 'show' | 'recoverFocus'>;
}

export function createAsking(store: ChatStore, deps: AskingDeps): Asking {
  const { site, connection, screen } = deps;
  const { state, change } = store;
  const placing = createPlacing(store, deps);
  /** Only these, and not a question that the visitor asks before `resume`. */
  const cutOff = state().turns.filter((turn) => isBeingAnswered(turn));
  let request = new AbortController();

  function update(turn: ChatTurn): void {
    const { turns, locale } = state();
    change({ turns: withTurn(turns, turn), spoken: textOf(turn, languageOf(site, locale)) });
  }

  async function settle(turn: ChatTurn): Promise<ChatTurn> {
    try {
      return answeredTurn(await connection.ask(turn, state().locale, request.signal));
    } catch (error) {
      return { ...turn, problem: problemOf(error) };
    }
  }

  /** Whether it has an answer now. */
  async function deliver(turn: ChatTurn): Promise<boolean> {
    request = new AbortController();
    update(turn);
    screen.follow(turn.id);
    const settled = await settle(turn);
    const isFollowing = screen.isFollowing(turn.id);
    change({ arrived: turn.id });
    update(settled);
    if (settled.answer && isFollowing) {
      // The answer is taller than the line that said "searching", so its question goes to the top again.
      screen.show(turn.id);
    } else if (settled.answer) {
      change({ below: turn.id });
    }
    screen.recoverFocus();
    return settled.answer !== null;
  }

  async function askAgain(turn: ChatTurn): Promise<void> {
    placing.moveDown(turn.id);
    if (await deliver(turn)) {
      await placing.moveBack(turn.id);
    }
  }

  function ask(text: string): boolean {
    const { turns, draft, isBusy } = state();
    const question = text.trim();
    if (question === '' || question.length > site.maxQuestion || isBusy) {
      return false;
    }
    const turn = { id: crypto.randomUUID(), question, answer: null, problem: null };
    screen.leave(question);
    // A suggestion does not wipe what is half written.
    change({ turns: [...turns, turn], draft: draft.trim() === question ? '' : draft });
    void deliver(turn);
    return true;
  }

  return {
    ask,
    // The state and not the page, which can still show the text from before the last letter.
    send: () => ask(state().draft),
    retry(turn) {
      if (!state().isBusy) {
        void askAgain({ ...turn, problem: null });
      }
    },
    cancel: () => request.abort(),
    async resume() {
      for (const turn of cutOff) {
        // The visitor can have started over in the meantime.
        if (state().turns.includes(turn)) {
          await deliver(turn);
        }
      }
    },
  };
}

/** The same turns, with this one in the place of the one that has its `id`. */
function withTurn(turns: ChatTurn[], changed: ChatTurn): ChatTurn[] {
  return turns.map((turn) => (turn.id === changed.id ? changed : turn));
}
