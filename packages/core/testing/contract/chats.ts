import { expect, it } from 'vitest';
import { INTERRUPTED_AFTER, MAX_TURNS } from '../../src/chat/chat-store.ts';
import type { Database } from '../../src/database.ts';
import { DAY } from '../../src/shared/time.ts';
import {
  actOf,
  type Current,
  conversationOf,
  FIRST,
  finishOf,
  givenChat,
  givenSite,
  NOW,
  SITE,
  turnOf,
  visitorOf,
} from './given.ts';

const FAILED = { outcome: 'failed' } as const;

async function givenTurn({ chats }: Database, index: number): Promise<void> {
  await chats.begin(visitorOf('c'), turnOf(`t${index}`));
  await chats.finish(finishOf(`t${index}`, 'Acum.'));
}

async function turnsOf({ chats }: Database, conversation = 'c'): Promise<unknown[]> {
  const chat = await chats.read(conversation, NOW);
  return chat?.turns ?? [];
}

export function chatTests(current: Current): void {
  it('a chat is found by its token on its own site, until it expires', async () => {
    const { main, other } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    expect(await main.chats.ofVisitor(visitor, NOW)).toStrictEqual({ locale: 'ro', turns: [] });
    expect(await main.chats.ofVisitor(visitor, NOW + DAY)).toBeNull();
    expect(await main.chats.ofVisitor({ ...visitor, tokenHash: 'x' }, NOW)).toBeNull();
    expect(await main.chats.ofVisitor({ ...visitor, site: 'blog' }, NOW)).toBeNull();
    expect(await other.chats.ofVisitor(visitor, NOW)).toBeNull();
  });

  it('is not opened while its site is off, and then it does not count either', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    expect(await main.chats.open(conversationOf('c'), 'hash-c')).toBe(false);
    expect(await main.chats.read('c', NOW)).toBeNull();
    expect(await main.usage.inMonth(SITE, '2026-01-31')).toMatchObject({ days: [], models: [] });
  });

  it('the visitor reads what was answered, and not what failed or is at work', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    await main.chats.finish(finishOf('t', 'Acum.'));
    await main.chats.begin(visitor, turnOf('u', { now: NOW + 1 }));
    await main.chats.finish(finishOf('u', null, FAILED));
    await main.chats.begin(visitor, turnOf('v', { now: NOW + 2 }));
    const sources = [{ title: 'Program', url: null }];
    const turn = { id: 't', question: 'Când?', outcome: 'answered', text: 'Acum.', sources };
    const turns = [{ ...turn, helpful: null }];
    expect(await main.chats.ofVisitor(visitor, NOW)).toStrictEqual({ locale: 'ro', turns });
  });

  it('nothing can be read, asked or rated after its date, also before it is deleted', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await givenTurn(main, 0);
    const now = NOW + DAY;
    expect(await main.chats.ofVisitor(visitor, now)).toBeNull();
    expect(await main.chats.begin(visitor, turnOf('t', { now }))).toStrictEqual({
      state: 'closed',
    });
    expect(await main.chats.rate(visitor, { turn: 't0', helpful: true, now })).toBe(false);
  });

  it('a question from the last moment of a chat is still answered', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t', { now: NOW + DAY - 1 }));
    expect(await main.chats.expire(NOW + DAY)).toBe(0);
    const at = NOW + DAY + 5000;
    expect(await main.chats.finish(finishOf('t', 'Acum.', { at }))).toMatchObject({
      answer: 'Acum.',
    });
    // Another try has the turn, so it does not keep the chat any longer.
    await main.chats.begin(visitor, turnOf('t', { attempt: 'again', now: at }));
    expect(await main.chats.expire(NOW + DAY - 1 + INTERRUPTED_AFTER)).toBe(1);
  });

  it('does the work of a turn once', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    const { chats } = main;
    const attempts = Array.from({ length: 10 }, async (_, index) =>
      chats.begin(visitor, turnOf('t', { attempt: `${index}` })),
    );
    const begun = await Promise.all(attempts);
    expect(begun.filter(({ state }) => state === 'new')).toHaveLength(1);
    expect(begun.filter(({ state }) => state === 'busy')).toHaveLength(9);
  });

  it('gives a finished answer again, but not for another question', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await givenTurn(main, 0);
    const again = turnOf('t0', { attempt: 'again' });
    const turn = { answer: 'Acum.', question: 'Când?', helpful: null };
    expect(await main.chats.begin(visitor, again)).toMatchObject({ state: 'done', turn });
    const changed = await main.chats.begin(visitor, { ...again, question: 'Unde?' });
    expect(changed).toStrictEqual({ state: 'closed' });
  });

  it('answers one question of a chat at a time', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    expect(await main.chats.begin(visitor, turnOf('u'))).toStrictEqual({ state: 'busy' });
    expect(await turnsOf(main)).toHaveLength(1);
    await main.chats.finish(finishOf('t', 'Acum.'));
    expect(await main.chats.begin(visitor, turnOf('u'))).toMatchObject({ state: 'new' });
  });

  it('of many questions of a chat at once, one is answered', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    const begun = await Promise.all(
      Array.from({ length: 10 }, async (_, index) =>
        main.chats.begin(visitor, turnOf(`t${index}`)),
      ),
    );
    expect(begun.filter(({ state }) => state === 'new')).toHaveLength(1);
    expect(begun.filter(({ state }) => state === 'busy')).toHaveLength(9);
    expect(await turnsOf(main)).toHaveLength(1);
  });

  it('takes no question for a chat that is over or a site that is off', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const visitor = await givenChat(main);
    const closed = { state: 'closed' };
    const late = turnOf('t', { now: NOW + DAY });
    expect(await main.chats.begin(visitor, late)).toStrictEqual(closed);
    expect(await main.chats.begin(visitorOf('none'), turnOf('t'))).toStrictEqual(closed);
    await main.sites.use(actOf(owner), { id: SITE, version: null, expected: 0 });
    expect(await main.chats.begin(visitor, turnOf('t'))).toStrictEqual(closed);
    expect(await turnsOf(main)).toStrictEqual([]);
  });

  it('a turn that failed can be sent again, and then it begins with nothing', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    const sources = [{ title: 'Program', url: null }];
    await main.chats.finish(finishOf('t', null, { ...FAILED, sources }));
    const again = await main.chats.begin(visitor, turnOf('t', { attempt: 'again' }));
    expect(again).toMatchObject({ state: 'new', earlier: [] });
    const empty = { answer: null, outcome: null, record: null, helpful: null, sources: [] };
    expect(await turnsOf(main)).toMatchObject([empty]);
  });

  it('a turn that was interrupted can be sent again, and the late first try does not count', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    const { chats } = main;
    await chats.begin(visitor, turnOf('t'));
    const soon = turnOf('t', { attempt: 'second', now: NOW + INTERRUPTED_AFTER - 1 });
    expect(await chats.begin(visitor, soon)).toStrictEqual({ state: 'busy' });
    const later = { ...soon, now: NOW + INTERRUPTED_AFTER };
    expect(await chats.begin(visitor, later)).toMatchObject({ state: 'new' });
    expect(await chats.finish(finishOf('t', 'târziu'))).toMatchObject({ outcome: null });
    const good = finishOf('t', 'bine', { attempt: 'second' });
    expect(await chats.finish(good)).toMatchObject({ answer: 'bine' });
    expect(await chats.finish(finishOf('t', 'târziu'))).toMatchObject({ answer: 'bine' });
  });

  it('a question that was interrupted has failed, and its late answer is not stored', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    const now = NOW + INTERRUPTED_AFTER;
    expect(await main.chats.begin(visitor, turnOf('u', { now }))).toMatchObject({ state: 'new' });
    const failed = { answer: null, outcome: 'failed' };
    expect(await main.chats.finish(finishOf('t', 'târziu'))).toMatchObject(failed);
    expect(await main.chats.expire(now + INTERRUPTED_AFTER - 1)).toBe(0);
    expect(await turnsOf(main)).toMatchObject([failed, { outcome: null }]);
    expect(await main.chats.expire(now + INTERRUPTED_AFTER)).toBe(0);
    expect(await turnsOf(main)).toMatchObject([failed, failed]);
    const { days } = await main.usage.inMonth(SITE, '2026-02-01');
    expect(days).toMatchObject([{ answers: { failed: 2 } }]);
  });

  it('a question that is changed and sent again is found by its new words only', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t', { question: 'prima' }));
    await main.chats.finish(finishOf('t', null, FAILED));
    await main.chats.begin(visitor, turnOf('t', { attempt: 'again', question: 'a doua' }));
    const { entries: found } = await main.chats.list({ site: SITE, text: 'a doua' }, FIRST);
    const { entries: gone } = await main.chats.list({ site: SITE, text: 'prima' }, FIRST);
    expect([found.length, gone.length]).toStrictEqual([1, 0]);
  });

  it('a very long chat takes no more questions', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    for (let index = 0; index < MAX_TURNS; index += 1) {
      await givenTurn(main, index);
    }
    expect(await turnsOf(main)).toHaveLength(MAX_TURNS);
    expect(await main.chats.begin(visitor, turnOf('more'))).toStrictEqual({ state: 'closed' });
    const again = turnOf('t0', { attempt: 'again' });
    expect(await main.chats.begin(visitor, again)).toMatchObject({ state: 'done' });
  }, 60_000);

  it('feedback can be given, changed and taken back, only in its own chat', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    const stranger = await givenChat(main, 'd');
    await main.chats.begin(visitor, turnOf('t'));
    const opinion = { turn: 't', helpful: true, now: NOW };
    expect(await main.chats.rate(visitor, opinion)).toBe(false);
    await main.chats.finish(finishOf('t', 'a'));
    for (const helpful of [true, false, null]) {
      expect(await main.chats.rate(visitor, { ...opinion, helpful })).toBe(true);
      expect(await turnsOf(main)).toMatchObject([{ helpful }]);
    }
    expect(await main.chats.rate(stranger, opinion)).toBe(false);
  });

  it('there is no opinion about a question that failed', async () => {
    const { main } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('t'));
    await main.chats.finish(finishOf('t', null, FAILED));
    expect(await main.chats.rate(visitor, { turn: 't', helpful: true, now: NOW })).toBe(false);
  });
}
