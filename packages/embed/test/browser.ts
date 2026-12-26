// What a browser and the server give to the chat page, as the tests need it.
import type { PublicSite, TurnView } from '@website-assistant/core';
import { vi } from 'vitest';

export const SITE: PublicSite = {
  id: 'shop',
  name: 'Atelier',
  locale: 'ro',
  texts: {
    ro: {
      scope: 'Întreabă de reparații.',
      suggestions: [],
      fallback: 'Nu știu.',
      greeting: null,
      button: null,
      field: null,
    },
    en: {
      scope: 'Ask about repairs.',
      suggestions: [],
      fallback: 'I do not know.',
      greeting: null,
      button: null,
      field: null,
    },
  },
  contacts: [],
  privacyUrl: null,
  look: { logo: null, logoDark: null, questions: 'headings' },
  retentionDays: 30,
  maxQuestion: 20,
};

export const TURN: TurnView = {
  id: 't',
  question: 'Când?',
  outcome: 'answered',
  text: 'Luni.',
  sources: [],
  helpful: null,
};

/** The storage of one tab. The map is what it holds. */
export function stubStorage(kept = new Map<string, string>()): Map<string, string> {
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      kept.set(key, value);
    },
    removeItem: (key: string) => {
      kept.delete(key);
    },
  });
  return kept;
}

/** Some browsers block the storage of an iframe. */
export function stubBlockedStorage(): void {
  function refuse(): never {
    throw new Error('denied');
  }
  vi.stubGlobal('sessionStorage', { getItem: refuse, setItem: refuse, removeItem: refuse });
}

export interface Reply {
  status: number;
  body?: unknown;
}

export interface Sent {
  method: string | undefined;
  path: string;
  token: string | null;
  body: unknown;
}

/** Answers with these, in this order. "Lost" is a network that fails, and "hangs" an answer that never comes. */
export function stubServer(...replies: (Reply | 'lost' | 'hangs')[]): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', async (path: string, { method, headers, body, signal }: RequestInit) => {
    const token = new Headers(headers).get('Authorization');
    sent.push({
      method,
      path,
      token: token === null ? null : token.replace('Bearer ', ''),
      body: typeof body === 'string' ? JSON.parse(body) : null,
    });
    const reply = replies.shift() ?? { status: 500 };
    if (reply === 'lost') {
      throw new TypeError('Failed to fetch');
    }
    if (reply === 'hangs') {
      return neverUnless(signal);
    }
    const { status, body: answer = {} } = reply;
    const text = typeof answer === 'string' ? answer : JSON.stringify(answer);
    return new Response(status === 204 ? null : text, { status });
  });
  return sent;
}

async function neverUnless(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => {
      reject(new DOMException('stopped', 'AbortError'));
    });
  });
}
