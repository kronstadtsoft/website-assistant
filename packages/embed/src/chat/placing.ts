// Where a question belongs that was sent more than once. The next answer is written from the chat in the order that the
// server has, and that is the order that comes back when the page is loaded again. So the visitor sees the same one.
import type { Connection } from '../connection/connection.ts';
import type { ChatStore, ChatTurn } from './chat-store.ts';
import type { Screen } from './screen.ts';

interface PlacingDeps {
  connection: Pick<Connection, 'history'>;
  screen: Pick<Screen, 'isFollowing' | 'show'>;
}

interface Placing {
  /** Before a question is sent again. For the server it comes after everything that has an answer by now. */
  moveDown: (id: string) => void;
  /**
   * After its answer. The server may have given it at the first try, when nobody waited for that any more. Then the
   * question still has its old place there. It stays where it is when the server does not say.
   */
  moveBack: (id: string) => Promise<void>;
}

export function createPlacing(
  { state, change }: ChatStore,
  { connection, screen }: PlacingDeps,
): Placing {
  /** The questions that the server has after this one. */
  async function laterThan(id: string): Promise<Set<string>> {
    try {
      const { turns } = await connection.history();
      const ids = turns.map((turn) => turn.id);
      return new Set(ids.includes(id) ? ids.slice(ids.lastIndexOf(id) + 1) : []);
    } catch {
      return new Set();
    }
  }

  return {
    moveDown(id) {
      const { turns } = state();
      const from = turns.findIndex((turn) => turn.id === id);
      const lastAnswered = turns.findLastIndex(({ answer }) => answer !== null);
      if (from !== -1 && from < lastAnswered) {
        change({ turns: moved(turns, from, lastAnswered) });
      }
    },
    async moveBack(id) {
      if (!state().turns.some((turn) => turn.id !== id && turn.answer !== null)) {
        return;
      }
      const later = await laterThan(id);
      // The visitor can have gone on, or started over, in the meantime.
      const { turns } = state();
      const from = turns.findIndex((turn) => turn.id === id);
      const place = turns.findIndex((turn) => later.has(turn.id));
      if (place === -1 || from < place) {
        return;
      }
      const isFollowing = screen.isFollowing(id);
      change({ turns: moved(turns, from, place) });
      if (isFollowing) {
        screen.show(id);
      }
    },
  };
}

function moved(turns: ChatTurn[], from: number, to: number): ChatTurn[] {
  return turns.toSpliced(from, 1).toSpliced(to, 0, ...turns.slice(from, from + 1));
}
