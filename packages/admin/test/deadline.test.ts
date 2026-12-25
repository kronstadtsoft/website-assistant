import { must } from '@website-assistant/core/must';
import { parseResponse } from 'hono/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportTurns } from '../src/conversations/conversations-data.ts';
import { words } from '../src/messages/messages.ts';
import { invite } from '../src/people/people-data.ts';
import { createQueryClient } from '../src/server/query-client.ts';
import { explain } from '../src/server/refusal.ts';
import { staff } from '../src/server/server.ts';
import { signInWithPasskey } from '../src/sign-in/passkeys.ts';
import { tryQuestion } from '../src/texts/texts-data.ts';

const OTHERWISE = 'That could not be done.';
const NEW_MEMBER = { name: 'Ion', email: 'ion@example.test', role: 'editor' as const };

/** The deadlines of the requests that are on their way. */
const deadlines: AbortController[] = [];

/** Nothing comes back, or an answer that begins and never ends. */
function stubSilence({ begins }: { begins: boolean }): void {
  vi.stubGlobal('fetch', async (_address: string, { signal }: RequestInit) => {
    const ends = new Promise<never>((_resolve, reject) => {
      signal?.addEventListener('abort', () => {
        reject(new DOMException('too late', 'TimeoutError'));
      });
    });
    return begins ? new Response(new ReadableStream({ pull: async () => ends })) : ends;
  });
}

/** What the screen says about this request when its time is over. */
async function saidAfter(request: Promise<unknown>): Promise<string> {
  const [result] = await Promise.all([Promise.allSettled([request]), timeIsOver()]);
  const [{ status, ...rest }] = result;
  return status === 'rejected' && 'reason' in rest ? explain(rest.reason, OTHERWISE) : status;
}

async function timeIsOver(): Promise<void> {
  const deadline = await vi.waitFor(() => must(deadlines.shift(), 'a deadline'));
  deadline.abort();
}

describe('a request that gets no answer', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', { onLine: true });
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
      const deadline = new AbortController();
      deadlines.push(deadline);
      return deadline.signal;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    deadlines.length = 0;
  });

  it.each([
    ['at all', { begins: false }],
    ['that ends', { begins: true }],
  ])('%s says that the change may have been made', async (_name, silence) => {
    stubSilence(silence);
    expect(await saidAfter(invite(NEW_MEMBER))).toBe(words.general.notKnown);
  });

  it('says only that it did not work when nothing can have changed', async () => {
    stubSilence({ begins: false });
    const wanted = { site: 'shop', wanted: {} };
    expect(await saidAfter(parseResponse(staff.sites.$get()))).toBe(OTHERWISE);
    expect(await saidAfter(exportTurns(wanted))).toBe(OTHERWISE);
    expect(await saidAfter(tryQuestion({ site: 'shop', question: 'Când?', instead: null }))).toBe(
      OTHERWISE,
    );
    expect(await saidAfter(signInWithPasskey())).toBe(OTHERWISE);
  });

  it('is not made again by itself, and then the page shows what there is now', async () => {
    stubSilence({ begins: false });
    const client = createQueryClient();
    const queryKey = ['people'];
    client.setQueryData(queryKey, []);
    const load = client.query({ queryKey: ['sites'], queryFn: async () => staff.sites.$get() });
    expect(await saidAfter(load)).toBe(OTHERWISE);
    const change = client.getMutationCache().build(client, { mutationFn: invite });
    expect(await saidAfter(change.execute(NEW_MEMBER))).toBe(words.general.notKnown);
    expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);
  });
});
