import { expect, it } from 'vitest';
import type { TurnFilter } from '../../src/chat/chat-store.ts';
import type { Database } from '../../src/database.ts';
import type { Cursor } from '../../src/shared/page.ts';
import { DAY } from '../../src/shared/time.ts';
import { sampleSettings } from '../samples.ts';
import {
  actOf,
  type Current,
  FIRST,
  finishOf,
  givenChat,
  givenSite,
  NOW,
  SITE,
  turnOf,
  visitorOf,
} from './given.ts';

const NOTHING = { entries: [], next: null };

/** Finished turns in the chat `c`: t0, t1 and so on, a millisecond apart. One without an answer ends with the fallback. */
async function givenTurns({ chats }: Database, turns: [string, string | null][]): Promise<void> {
  for (const [index, [question, answer]] of turns.entries()) {
    await chats.begin(visitorOf('c'), turnOf(`t${index}`, { question, now: NOW + index }));
    await chats.finish(finishOf(`t${index}`, answer));
  }
}

/** Every page of the list, one after the other. */
async function pagesOf({ chats }: Database, limit: number): Promise<string[][]> {
  const pages: string[][] = [];
  let after: Cursor | undefined;
  do {
    const { entries, next } = await chats.list({ site: SITE, after }, { limit, now: NOW });
    pages.push(entries.map(({ conversation, id }) => `${conversation} ${id}`));
    after = next ?? undefined;
  } while (after);
  return pages;
}

export function deletionTests(current: Current): void {
  it('a chat that staff delete is gone for everybody', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const visitor = await givenChat(main);
    await givenTurns(main, [['Când?', 'Acum.']]);
    const { chats } = main;
    await chats.remove(actOf(owner), 'c');
    expect(await chats.read('c', NOW)).toBeNull();
    expect(await chats.ofVisitor(visitor, NOW)).toBeNull();
    expect(await chats.begin(visitor, turnOf('u'))).toStrictEqual({ state: 'closed' });
    expect(await chats.rate(visitor, { turn: 't0', helpful: true, now: NOW })).toBe(false);
    expect(await chats.list({ site: SITE }, FIRST)).toStrictEqual(NOTHING);
    await expect(chats.remove(actOf(owner), 'c')).rejects.toThrow('not found');
  });

  it('a visitor can delete only their own chat', async () => {
    const { main, other } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    await givenChat(main, 'd');
    for (const stranger of [
      { ...visitor, tokenHash: 'x' },
      { ...visitor, site: 'blog' },
    ]) {
      expect(await main.chats.idOf(stranger)).toBeNull();
      await main.chats.removeOwn(stranger);
    }
    expect(await other.chats.idOf(visitor)).toBeNull();
    await other.chats.removeOwn(visitor);
    expect(await main.chats.idOf(visitor)).toBe('c');
    await main.chats.removeOwn(visitor);
    expect(await main.chats.idOf(visitor)).toBeNull();
    expect(await main.chats.read('d', NOW)).not.toBeNull();
  });

  it('tells a chat in which nobody has asked anything from the others when it deletes one', async () => {
    const { main, other } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    const quiet = await givenChat(main, 'd');
    await main.chats.begin(visitor, turnOf('t'));
    expect(await main.chats.removeEmpty(visitor)).toBe(false);
    expect(await main.chats.removeEmpty({ ...quiet, site: 'blog' })).toBe(false);
    expect(await other.chats.removeEmpty(quiet)).toBe(false);
    expect(await main.chats.removeEmpty(quiet)).toBe(true);
    expect(await main.chats.removeEmpty(quiet)).toBe(false);
    expect(await main.chats.idOf(quiet)).toBeNull();
    expect(await main.chats.idOf(visitor)).toBe('c');
  });

  it('is deleted when its time is over, with all its questions', async () => {
    const { main } = current();
    await givenSite(main);
    await givenChat(main);
    await givenTurns(main, [['Când?', 'Acum.']]);
    expect(await main.chats.expire(NOW + DAY - 1)).toBe(0);
    // From that moment on nobody reads it, also before the timer comes by.
    expect(await main.chats.read('c', NOW + DAY)).toBeNull();
    const then = { limit: 5, now: NOW + DAY };
    expect(await main.chats.list({ site: SITE }, then)).toStrictEqual(NOTHING);
    expect(await main.chats.expire(NOW + DAY)).toBe(1);
    expect(await main.chats.read('c', NOW)).toBeNull();
  });

  it('an answer that arrives after its chat was deleted leaves nothing behind', async () => {
    const { main } = current();
    await givenSite(main);
    for (let index = 0; index < 10; index += 1) {
      const conversation = `c${index}`;
      const visitor = await givenChat(main, conversation);
      await main.chats.begin(visitor, turnOf('t'));
      const late = finishOf('t', 'a', { conversation, expiresAt: NOW + 9 * DAY });
      const [stored] = await Promise.all([
        main.chats.finish(late),
        main.chats.removeOwn(visitor),
        main.chats.begin(visitor, turnOf('u')),
      ]);
      expect([undefined, 'a']).toContain(stored?.answer);
      expect(await main.chats.finish(late)).toBeNull();
      expect(await main.chats.read(conversation, NOW)).toBeNull();
    }
    expect(await main.chats.list({ site: SITE }, FIRST)).toStrictEqual(NOTHING);
  });
}

export function historyTests(current: Current): void {
  it('staff find questions by filter, the newest first', async () => {
    const { main, other } = current();
    await givenSite(main);
    await givenChat(main);
    await givenTurns(main, [
      ['Întrebarea 0', 'ok'],
      ['Întrebarea 1', null],
      ['Întrebarea 2', 'ok'],
      [String.raw`Reducere 50%_\?`, null],
      ['Cât?', 'Șase lei, la ȚINTĂ.'],
    ]);
    async function idsOf(filter: Partial<TurnFilter>): Promise<string[]> {
      const { entries } = await main.chats.list({ site: SITE, ...filter }, FIRST);
      return entries.map(({ id }) => id);
    }
    expect(await idsOf({})).toStrictEqual(['t4', 't3', 't2', 't1', 't0']);
    expect(await idsOf({ outcome: 'fallback' })).toStrictEqual(['t3', 't1']);
    expect(await idsOf({ reasons: ['shown', 'budget'] })).toStrictEqual(['t4', 't2', 't0']);
    expect(await idsOf({ locale: 'en' })).toStrictEqual([]);
    expect(await idsOf({ from: NOW + 1, until: NOW + 3 })).toStrictEqual(['t2', 't1']);
    expect(await idsOf({ text: String.raw`50%_` })).toStrictEqual(['t3']);
    expect(await idsOf({ text: '%' })).toStrictEqual(['t3']);
    expect(await idsOf({ text: 'ȘASE LEI' })).toStrictEqual(['t4']);
    expect(await idsOf({ text: 'tinta' })).toStrictEqual(['t4']);
    expect(await idsOf({ site: 'blog' })).toStrictEqual([]);
    // More of them than a statement can have values.
    const reasons = Array.from({ length: 200 }, () => 'shown' as const);
    expect(await idsOf({ reasons })).toStrictEqual(['t4', 't2', 't0']);
    expect(await other.chats.list({ site: SITE }, FIRST)).toStrictEqual(NOTHING);
  });

  it('they read it in pages, also when two chats have the same question at the same moment', async () => {
    const { main } = current();
    await givenSite(main);
    // The browser of a visitor gives a question its identifier, so two of them can be the same.
    for (const conversation of ['c', 'd', 'e']) {
      const visitor = await givenChat(main, conversation);
      await main.chats.begin(visitor, turnOf('t'));
      await main.chats.finish(finishOf('t', 'Acum.', { conversation }));
      await main.chats.begin(visitor, turnOf('u'));
      await main.chats.finish(finishOf('u', 'Acum.', { conversation }));
    }
    const all = ['e u', 'e t', 'd u', 'd t', 'c u', 'c t'];
    expect(await pagesOf(main, 10)).toStrictEqual([all]);
    expect(await pagesOf(main, 6)).toStrictEqual([all]);
    expect(await pagesOf(main, 1)).toStrictEqual(all.map((one) => [one]));
    expect((await pagesOf(main, 4)).map((page) => page.length)).toStrictEqual([4, 2]);
  });

  it('they take them along, and it is written down who did', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenChat(main);
    await givenTurns(main, [
      ['Unu', 'ok'],
      ['Doi', null],
    ]);
    await givenChat(main, 'd');
    const filter = { site: SITE, conversation: 'c' };
    const taken = await main.chats.export(actOf(owner), filter, { limit: 1, now: NOW });
    expect(taken).toStrictEqual(await main.chats.list(filter, { limit: 1, now: NOW }));
    expect(taken).toMatchObject({ entries: [{ question: 'Doi' }], next: { at: NOW + 1 } });
    expect(
      await main.chats.export(actOf(owner), { ...filter, conversation: 'd' }, FIRST),
    ).toStrictEqual(NOTHING);
    const { entries } = await main.audit.list(null, 9);
    const noted = entries.filter(({ action }) => action === 'conversations.exported');
    const entry = { person: { id: owner.id }, target: { id: SITE, name: SITE } };
    expect(noted).toMatchObject([entry, entry]);
    const nowhere = main.chats.export(actOf(owner), { site: 'blog' }, FIRST);
    await expect(nowhere).rejects.toThrow('not found');
  });

  it('they cannot take a conversation along that is gone, or that is of another site', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.sites.create(actOf(owner), { id: 'blog', settings: sampleSettings() });
    await givenChat(main);
    await givenTurns(main, [['Unu', 'ok']]);
    async function takes(site: string, now: number): Promise<unknown> {
      return main.chats.export(actOf(owner), { site, conversation: 'c' }, { limit: 9, now });
    }
    await expect(takes('blog', NOW)).rejects.toThrow('not found');
    await expect(takes(SITE, NOW + DAY)).rejects.toThrow('not found');
    await main.chats.remove(actOf(owner), 'c');
    await expect(takes(SITE, NOW)).rejects.toThrow('not found');
  });
}
