// Somebody who talks to the assistant.
import type { TurnView } from '@website-assistant/core';
import type { Installation, Reply } from './installation.ts';

export interface Visitor {
  /** The same `turn` can be sent again. */
  ask: (question: string, turn?: string) => Promise<Reply>;
  answerTo: (question: string) => Promise<TurnView>;
  /** Deletes the conversation. */
  forget: () => Promise<Reply>;
}

/** `address` is where they are. All who say nothing about it share one network, and its limits. */
export async function openChat(place: Installation, address?: string): Promise<Visitor> {
  const from = address === undefined ? {} : { 'CF-Connecting-IP': address };
  const body = { locale: 'ro' };
  const opened = await place.chat('POST', '/api/demo/conversations', { body, headers: from });
  const { token } = expected(201, opened).json as { token: string };
  const headers = { ...from, Authorization: `Bearer ${token}` };

  async function ask(question: string, turn: string = crypto.randomUUID()): Promise<Reply> {
    return place.chat('PUT', `/api/demo/turns/${turn}`, { body: { question }, headers });
  }

  return {
    ask,
    answerTo: async (question) => expected(200, await ask(question)).json as TurnView,
    forget: async () => place.chat('DELETE', '/api/demo/conversation', { headers }),
  };
}

function expected(status: number, reply: Reply): Reply {
  if (reply.status !== status) {
    throw new Error(`${reply.status} instead of ${status}: ${reply.text}`);
  }
  return reply;
}
