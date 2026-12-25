import type { Draft, TextState, WholeText } from '@website-assistant/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY } from '../src/texts/draft-values.ts';
import { showAgain, store, type Work } from '../src/texts/texts-data.ts';

/** What the panel sent, and what the server answers to each request: nothing, a refusal, or the new text. */
const sent: { method: string; path: string; body: unknown }[] = [];
const answers: (Response | undefined)[] = [];
vi.stubGlobal('fetch', async (address: string, { method, body }: RequestInit) => {
  const { pathname } = new URL(address, 'http://localhost');
  sent.push({ method: method ?? '', path: pathname, body: await new Response(body).json() });
  return answers.shift() ?? new Response(null, { status: 204 });
});
function refusal(): Response {
  return Response.json({ error: 'changed' }, { status: 409 });
}
const DRAFT: Draft = { ...EMPTY, title: 'Program', body: 'De luni' };
const TEXT: TextState = {
  id: 'a',
  site: 'shop',
  title: 'Program',
  published: null,
  startsAt: null,
  endsAt: null,
  latest: 2,
  updatedAt: 1,
  before: null,
  decided: 5,
};
const NEW: Work = {
  site: 'shop',
  id: 'a',
  text: null,
  known: { number: 0, draft: { ...DRAFT, body: '' } },
  sent: DRAFT,
  isPublic: true,
  over: null,
};
/** The server has just made it from what was sent. */
const FIRST: WholeText = {
  text: { ...TEXT, latest: 1, decided: 0 },
  revisions: [{ ...DRAFT, number: 1, author: 'Ana', createdAt: 9 }],
};
const KNOWN: Work = { ...NEW, text: TEXT, known: { number: 2, draft: DRAFT } };

describe('saving a text', () => {
  beforeEach(() => {
    sent.length = 0;
  });

  it('that is new sends the identifier that it has had since it was opened', async () => {
    answers.push(Response.json(FIRST, { status: 201 }));
    expect(await store(NEW)).toStrictEqual({ number: 1, first: FIRST, failure: null });
    expect(sent).toStrictEqual([
      { method: 'POST', path: '/api/sites/shop/texts', body: { id: 'a', draft: DRAFT } },
      { method: 'PUT', path: '/api/texts/a/published', body: { expected: 0, revision: 1 } },
    ]);
  });

  it('makes no new version when nothing has changed', async () => {
    expect(await store(KNOWN)).toStrictEqual({ number: 2, first: null, failure: null });
    expect(sent).toStrictEqual([
      { method: 'PUT', path: '/api/texts/a/published', body: { expected: 5, revision: 2 } },
    ]);
  });

  it('goes over the version of a colleague only when somebody said so', async () => {
    expect(await store({ ...KNOWN, isPublic: false, over: 4 })).toMatchObject({ number: 5 });
    expect(sent).toStrictEqual([
      { method: 'PUT', path: '/api/texts/a', body: { expected: 4, draft: DRAFT } },
    ]);
  });

  it('says that it is saved also when it could not be published', async () => {
    answers.push(Response.json(FIRST, { status: 201 }), refusal());
    const stored = await store(NEW);
    expect(stored).toMatchObject({ number: 1, first: FIRST });
    expect(stored.failure).toBeInstanceOf(Error);
  });
});

describe('publishing everything again after a restore', () => {
  const waiting = ['a', 'b', 'c'].map((id) => ({ ...TEXT, id, before: 1 }));

  it('says how far it came', async () => {
    expect(await showAgain(waiting)).toStrictEqual({ done: 3, failure: null });
    answers.push(undefined, refusal());
    const stopped = await showAgain(waiting);
    expect(stopped.done).toBe(1);
    expect(stopped.failure).toBeInstanceOf(Error);
  });
});
