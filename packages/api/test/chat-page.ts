// The chat page, as far as our requests go: one visitor of the test shop.
import type { ChatDeps } from '@website-assistant/core';
import { SITE } from '@website-assistant/core/testing/shop/shop';
import { type Visitor, visit } from '@website-assistant/core/testing/shop/visitor';
import type { Hono } from 'hono';
import { createChatApi } from '../src/index.ts';

const FILES: Record<string, Response> = {
  '/loader.js': new Response('start(CONFIG);'),
  '/chat.html': new Response('<!doctype html>'),
};

const ORIGIN = 'https://chat.example';

export class ChatPage {
  readonly api: Hono;
  readonly visitor: Visitor;
  /** Work that goes on after the answer. */
  readonly after: Promise<unknown>[] = [];
  /** What went wrong without being the fault of whoever asked. */
  readonly failures: Error[] = [];
  /** The built files, which a test can take away. */
  readonly files = new Map(Object.entries(FILES));

  constructor(visitor: Visitor, chat = visitor.chat) {
    this.visitor = visitor;
    this.api = createChatApi({
      chat,
      files: async (path) => this.files.get(path)?.clone() ?? new Response(null, { status: 404 }),
      failed: (error) => {
        this.failures.push(error);
      },
      networkOf: () => 'network',
      after: (work) => {
        this.after.push(work);
      },
    });
  }

  async get(path: string, headers = {}): Promise<Response> {
    return this.api.request(`${ORIGIN}${path}`, { headers });
  }

  /** A request of the conversation that is open. `token` is null for somebody who has none. */
  async send(
    method: string,
    path: string,
    { body, headers = {}, token = this.visitor.token }: Sending = {},
  ): Promise<Response> {
    return this.api.request(`${ORIGIN}/api/${SITE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: ORIGIN,
        ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }
}

interface Sending {
  body?: unknown;
  headers?: Record<string, string>;
  token?: string | null;
}

export async function openPage(changes: Partial<ChatDeps> = {}): Promise<ChatPage> {
  return new ChatPage(await visit(undefined, changes));
}
