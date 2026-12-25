// What the visitor thinks of an answer. One request at a time brings it to the server, so an old one never wins.
import type { Connection } from '../connection/connection.ts';
import type { ChatStore, ChatTurn } from './chat-store.ts';

export interface Rating {
  /** Shows at once, and goes back to what the server has when it could not be sent. Null takes the rating back. */
  rate: (turn: ChatTurn, helpful: boolean | null) => Promise<void>;
}

export function createRating(
  { state, change }: ChatStore,
  connection: Pick<Connection, 'rate'>,
): Rating {
  const beingSent = new Set<string>();

  function show(id: string, helpful: boolean | null): void {
    const turns = state().turns.map((turn) =>
      turn.id === id && turn.answer ? { ...turn, answer: { ...turn.answer, helpful } } : turn,
    );
    change({ turns });
  }

  async function send(id: string, stored: boolean | null): Promise<void> {
    const wanted = state().turns.find((turn) => turn.id === id)?.answer?.helpful;
    if (wanted === undefined || wanted === stored) {
      return;
    }
    try {
      await connection.rate(id, wanted);
    } catch {
      show(id, stored);
      return;
    }
    // The visitor can have changed their mind in the meantime.
    await send(id, wanted);
  }

  return {
    async rate({ id, answer }, helpful) {
      show(id, helpful);
      if (answer && !beingSent.has(id)) {
        beingSent.add(id);
        await send(id, answer.helpful);
        beingSent.delete(id);
      }
    },
  };
}
