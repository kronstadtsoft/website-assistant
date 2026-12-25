import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Connection, connect } from '../src/connection/connection.ts';
import { type Problem, problemOf } from '../src/connection/problem.ts';
import { createRequests } from '../src/connection/requests.ts';
import { openTabStorage } from '../src/storage.ts';
import {
  type Reply,
  type Sent,
  SITE,
  stubBlockedStorage,
  stubServer,
  stubStorage,
  TURN,
} from './browser.ts';

const QUESTION = { id: 't', question: 'Când?' };
const CLOSED: Reply = { status: 410, body: { error: 'closed' } };
const DOWN: Reply = { status: 503, body: { error: 'unavailable' } };
const BUSY: Reply = { status: 409, body: { error: 'busy' } };
const GONE: Reply = { status: 204 };
const ANSWERED: Reply = { status: 200, body: TURN };

/** The page, as it is when it is loaded. */
function loaded(): Connection {
  return connect('shop', createRequests('shop'), openTabStorage());
}

function never(): AbortSignal {
  return new AbortController().signal;
}

/** For a request that fails later, while the test goes on. */
async function failureOf(request: Promise<unknown>): Promise<Problem | null> {
  try {
    await request;
    return null;
  } catch (error) {
    return problemOf(error);
  }
}

function routes(sent: Sent[]): string[] {
  return sent.map(({ method, path, token }) => `${method} ${path} ${token}`);
}

describe(connect, () => {
  let kept: Map<string, string>;

  beforeEach(() => {
    kept = stubStorage();
    vi.stubGlobal('navigator', { onLine: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('opens a conversation with the first question, not before', async () => {
    const sent = stubServer(
      { status: 200, body: SITE },
      { status: 201, body: { token: 'a' } },
      ANSWERED,
    );
    const connection = loaded();
    expect(await connection.site()).toStrictEqual(SITE);
    expect(await connection.history()).toStrictEqual({ turns: [], isOver: false });
    expect(sent).toHaveLength(1);
    expect(await connection.ask(QUESTION, 'ro', never())).toStrictEqual(TURN);
    expect(sent.slice(1)).toStrictEqual([
      { method: 'POST', path: '/api/shop/conversations', token: null, body: { locale: 'ro' } },
      { method: 'PUT', path: '/api/shop/turns/t', token: 'a', body: { question: 'Când?' } },
    ]);
  });

  it('sends the same question again after a failure', async () => {
    kept.set('tokens:shop', '["a"]');
    const sent = stubServer('lost', ANSWERED);
    const connection = loaded();
    await expect(connection.ask(QUESTION, 'ro', never())).rejects.toThrow('unavailable');
    await connection.ask(QUESTION, 'ro', never());
    expect(routes(sent)).toStrictEqual(['PUT /api/shop/turns/t a', 'PUT /api/shop/turns/t a']);
  });

  it('starts a new conversation once when the old one has expired', async () => {
    kept.set('tokens:shop', '["old"]');
    const sent = stubServer(CLOSED, { status: 201, body: { token: 'new' } }, CLOSED);
    await expect(loaded().ask(QUESTION, 'ro', never())).rejects.toThrow('closed');
    expect(sent.map(({ token }) => token)).toStrictEqual(['old', null, 'new']);
  });

  it('forgets a conversation that the server no longer has, but not when the server is down', async () => {
    kept.set('tokens:shop', '["a"]');
    stubServer(DOWN);
    await expect(loaded().history()).rejects.toThrow('unavailable');
    expect(kept.get('tokens:shop')).toBe('["a"]');
    stubServer(CLOSED);
    expect(await loaded().history()).toStrictEqual({ turns: [], isOver: true });
    expect(kept.has('tokens:shop')).toBe(false);
  });

  it('does not go back to a conversation that the visitor left while it was read', async () => {
    kept.set('tokens:shop', '["a"]');
    stubServer({ status: 200, body: { turns: [] } });
    const connection = loaded();
    const history = connection.history();
    connection.startOver();
    expect(await history).toStrictEqual({ turns: [], isOver: false });
    expect([connection.has('current'), connection.has('previous')]).toStrictEqual([false, true]);
  });

  it.each<[string, unknown]>([
    ['a list that is none', { turns: null }],
    ['an answer without its question', { turns: [{ ...TURN, question: undefined }] }],
    ['an unknown outcome', { turns: [{ ...TURN, outcome: 'new' }] }],
  ])('forgets nothing because of %s', async (_, body) => {
    kept.set('tokens:shop', '["a"]');
    stubServer({ status: 200, body });
    await expect(loaded().history()).rejects.toThrow('unavailable');
    expect(kept.get('tokens:shop')).toBe('["a"]');
  });

  it('does not ask in a new conversation what was deleted while it was answered', async () => {
    kept.set('tokens:shop', '["a"]');
    const sent = stubServer({ status: 410, body: { error: 'deleted' } });
    await expect(loaded().ask(QUESTION, 'ro', never())).rejects.toThrow('deleted');
    expect(sent).toHaveLength(1);
  });

  it('keeps the key when deleting fails, so the visitor can try again', async () => {
    kept.set('tokens:shop', '["a","b"]');
    stubServer(GONE, DOWN, GONE);
    const connection = loaded();
    await expect(connection.remove('current')).rejects.toThrow('unavailable');
    expect(kept.get('tokens:shop')).toBe('["b"]');
    await connection.remove('current');
    expect(kept.has('tokens:shop')).toBe(false);
  });

  it('knows that the visitor cancelled', async () => {
    kept.set('tokens:shop', '["a"]');
    const request = new AbortController();
    stubServer('hangs');
    const asked = loaded().ask(QUESTION, 'ro', request.signal);
    request.abort();
    await expect(asked).rejects.toThrow('cancelled');
  });

  it('knows that there is no internet', async () => {
    kept.set('tokens:shop', '["a"]');
    vi.stubGlobal('navigator', { onLine: false });
    stubServer('lost');
    await expect(loaded().ask(QUESTION, 'ro', never())).rejects.toThrow('offline');
  });

  it.each<[string, Reply, string]>([
    ['the reason that the server gives', { status: 429, body: { error: 'too many' } }, 'too many'],
    ['a reason from a newer server', { status: 400, body: { error: 'new' } }, 'unavailable'],
    ['a large request that never got there', { status: 413, body: '<html>' }, 'too long'],
    ['the error page of something in between', { status: 502, body: '<html>' }, 'unavailable'],
    ['the sign-in page of a hotel', { status: 200, body: '<html>' }, 'unavailable'],
    ['something else than an answer', { status: 200, body: { ok: true } }, 'unavailable'],
  ])('understands %s', async (_case, reply, problem) => {
    kept.set('tokens:shop', '["a"]');
    stubServer(reply);
    await expect(loaded().ask(QUESTION, 'ro', never())).rejects.toThrow(problem);
  });

  it('waits for an answer that another request is still writing', async () => {
    vi.useFakeTimers();
    kept.set('tokens:shop', '["a"]');
    const sent = stubServer(
      BUSY,
      { status: 200, body: { turns: [] } },
      { status: 200, body: { turns: [TURN] } },
    );
    const asked = loaded().ask(QUESTION, 'ro', never());
    await vi.advanceTimersByTimeAsync(5100);
    expect(await asked).toStrictEqual(TURN);
    expect(routes(sent)).toStrictEqual([
      'PUT /api/shop/turns/t a',
      'GET /api/shop/conversation a',
      'GET /api/shop/conversation a',
    ]);
  });

  it('gives up when that answer never comes', async () => {
    vi.useFakeTimers();
    kept.set('tokens:shop', '["a"]');
    const looks: Reply[] = Array.from({ length: 5 }, () => ({ status: 200, body: { turns: [] } }));
    const sent = stubServer(...Array.from({ length: 9 }, () => [BUSY, ...looks]).flat());
    const failure = failureOf(loaded().ask(QUESTION, 'ro', never()));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await failure).toBe('busy');
    expect(sent.filter(({ method }) => method === 'PUT')).toHaveLength(9);
  });

  it('can cancel while it waits', async () => {
    vi.useFakeTimers();
    kept.set('tokens:shop', '["a"]');
    const request = new AbortController();
    const sent = stubServer(BUSY);
    const failure = failureOf(loaded().ask(QUESTION, 'ro', request.signal));
    await vi.advanceTimersByTimeAsync(100);
    request.abort();
    expect(await failure).toBe('cancelled');
    expect(sent).toHaveLength(1);
  });

  it('can cancel before the conversation is open', async () => {
    const request = new AbortController();
    stubServer('hangs');
    const asked = loaded().ask(QUESTION, 'ro', request.signal);
    request.abort();
    await expect(asked).rejects.toThrow('cancelled');
  });

  it('shows and deletes every part of a conversation that went on in a new one', async () => {
    kept.set('tokens:shop', '["a"]');
    const second = { ...TURN, id: 'u' };
    stubServer(CLOSED, { status: 201, body: { token: 'b' } }, { status: 200, body: second });
    const connection = loaded();
    await connection.ask({ id: 'u', question: 'Când?' }, 'ro', never());
    expect(kept.get('tokens:shop')).toBe('["a","b"]');
    stubServer(
      { status: 200, body: { turns: [TURN] } },
      { status: 200, body: { turns: [second] } },
    );
    expect(await loaded().history()).toStrictEqual({ turns: [TURN, second], isOver: false });
    const sent = stubServer(GONE, GONE);
    await connection.remove('current');
    expect(routes(sent)).toStrictEqual([
      'DELETE /api/shop/conversation a',
      'DELETE /api/shop/conversation b',
    ]);
    expect(connection.has('current')).toBe(false);
  });

  it('rates an answer in the part that holds it', async () => {
    kept.set('tokens:shop', '["a","b"]');
    const sent = stubServer(CLOSED, GONE);
    await loaded().rate('t', true);
    expect(sent.map(({ token, body }) => [token, body])).toStrictEqual([
      ['b', { helpful: true }],
      ['a', { helpful: true }],
    ]);
  });

  it('says when no part holds the rated answer', async () => {
    kept.set('tokens:shop', '["a"]');
    stubServer(CLOSED);
    await expect(loaded().rate('t', null)).rejects.toThrow('closed');
  });

  it('can still delete the conversation from before a new one', async () => {
    kept.set('tokens:shop', '["a"]');
    const connection = loaded();
    connection.startOver();
    expect(connection.has('current')).toBe(false);
    expect(loaded().has('previous')).toBe(true);
    const sent = stubServer(DOWN, GONE);
    await expect(connection.remove('previous')).rejects.toThrow('unavailable');
    await connection.remove('previous');
    expect(sent.map(({ token }) => token)).toStrictEqual(['a', 'a']);
    expect(loaded().has('previous')).toBe(false);
  });

  it('works in a browser that blocks storage', async () => {
    stubBlockedStorage();
    const sent = stubServer({ status: 201, body: { token: 'a' } }, ANSWERED, ANSWERED);
    const connection = loaded();
    await connection.ask(QUESTION, 'ro', never());
    await connection.ask({ id: 'u', question: 'Când?' }, 'ro', never());
    expect(sent.map(({ token }) => token)).toStrictEqual([null, 'a', 'a']);
  });
});
