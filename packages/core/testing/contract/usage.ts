import { expect, it } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY, dayOf, MINUTE } from '../../src/shared/time.ts';
import { sampleRecord } from '../samples.ts';
import {
  actOf,
  type Current,
  costOf,
  finishOf,
  givenChat,
  givenOwner,
  givenPerson,
  givenSite,
  givenText,
  NOW,
  SITE,
  turnOf,
} from './given.ts';

const CAPS = { month: 100, day: 100 };

const TODAY = dayOf(NOW);

export function usageTests(current: Current): void {
  it('adds up what each model did, by day', async () => {
    const { main, other } = current();
    await givenSite(main);
    for (const at of [NOW - DAY, NOW, NOW]) {
      const hold = must(
        await main.money.hold({ site: SITE, amount: 20, caps: CAPS, now: at, by: null }),
      );
      await main.money.settle(hold, [costOf('small', 1), costOf('large', 9)]);
    }
    // In February.
    const later = must(
      await main.money.hold({ site: SITE, amount: 20, caps: CAPS, now: NOW + DAY, by: null }),
    );
    await main.money.settle(later, [costOf('small', 3)]);
    const { days, models, ...rest } = await main.usage.inMonth(SITE, '2026-01-02');
    // Staff tried questions, and no visitor has come yet.
    expect(rest).toMatchObject({ since: '2026-01-30', isVisited: false });
    const day = { conversations: 0, answers: {} };
    expect(days).toStrictEqual([
      { ...day, day: '2026-01-30', nanoUsd: 10 },
      { ...day, day: '2026-01-31', nanoUsd: 20 },
    ]);
    const usage = { fresh: 30, cacheRead: 9, cacheWrite: 3, out: 12 };
    expect(models).toStrictEqual([
      { model: 'large', calls: 6, usage, nanoUsd: 27 },
      { model: 'small', calls: 6, usage, nanoUsd: 3 },
    ]);
    const refusedAt = { month: null, day: null };
    const nothing = { since: null, isVisited: false, spent: 0, refusedAt, days: [], models: [] };
    expect(await other.usage.inMonth(SITE, '2026-01-02')).toStrictEqual(nothing);
  });

  it('begins with the first money that was held, also when nobody knows what became of it', async () => {
    const { main } = current();
    await givenSite(main);
    await main.money.hold({ site: SITE, amount: 200, caps: CAPS, now: NOW - DAY, by: null });
    expect(await main.usage.inMonth(SITE, TODAY)).toMatchObject({ since: null, spent: 0 });
    await main.money.hold({ site: SITE, amount: 20, caps: CAPS, now: NOW, by: null });
    expect(await main.usage.inMonth(SITE, TODAY)).toMatchObject({ since: TODAY, spent: 20 });
  });

  it('counts conversations and how their answers ended, and keeps that when they are deleted', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await givenText(main, owner, { id: 'a' });
    const visitor = await givenChat(main);
    await main.chats.begin(visitor, turnOf('one'));
    await main.chats.finish(finishOf('one', 'Da.'));
    // Sent twice, counted once.
    await main.chats.finish(finishOf('one', 'Da.'));
    await main.chats.begin(visitor, turnOf('two'));
    await main.chats.finish(finishOf('two', 'Da.', { behind: [{ textId: 'a', revision: 9 }] }));
    await main.chats.removeOwn(visitor);
    const { days, since, isVisited } = await main.usage.inMonth(SITE, TODAY);
    expect({ since, isVisited }).toStrictEqual({ since: TODAY, isVisited: true });
    const answers = { answered: 1, fallback: 1 };
    expect(days).toStrictEqual([{ day: '2026-01-31', conversations: 1, answers, nanoUsd: 0 }]);
  });
}

const FAILED = {
  outcome: 'failed',
  answer: null,
  record: sampleRecord({ reason: 'error' }),
} as const;

export function endedTests(current: Current): void {
  it('are the newest questions, and say how each of them ended', async () => {
    const { main, other } = current();
    await givenSite(main);
    const visitor = await givenChat(main);
    for (const [id, minutes] of [
      ['old', 25 * 60],
      ['one', 9 * 60],
      ['two', 8],
    ] as const) {
      const now = NOW - minutes * MINUTE;
      await main.chats.begin(visitor, turnOf(id, { now }));
      await main.chats.finish({ ...finishOf(id, 'Da.'), ...FAILED, at: now });
    }
    await main.chats.begin(visitor, turnOf('three', { now: NOW - 7 * MINUTE }));
    await main.chats.finish(finishOf('three', 'Da.'));
    // Nobody ever finished it.
    await main.chats.begin(visitor, turnOf('four', { now: NOW - 5 * MINUTE }));
    const all = [
      { askedAt: NOW - 5 * MINUTE, failed: true },
      { askedAt: NOW - 7 * MINUTE, failed: false },
      { askedAt: NOW - 8 * MINUTE, failed: true },
      { askedAt: NOW - 9 * 60 * MINUTE, failed: true },
    ];
    expect(await main.usage.ended(SITE, NOW, 9)).toStrictEqual(all);
    expect(await main.usage.ended(SITE, NOW, 2)).toStrictEqual(all.slice(0, 2));
    // The question that is still being answered says nothing yet.
    const before = NOW - 5 * MINUTE;
    expect(await main.usage.ended(SITE, before, 9)).toMatchObject(all.slice(1));
    expect(await main.usage.ended('blog', NOW, 9)).toStrictEqual([]);
    expect(await other.usage.ended(SITE, NOW, 9)).toStrictEqual([]);
  });

  it('have failed too when a model cannot be used and the visitor only got the contacts', async () => {
    const { main } = current();
    await givenSite(main);
    await main.chats.begin(await givenChat(main), turnOf('t', { now: NOW }));
    await main.chats.finish({ ...finishOf('t', 'Da.'), ...FAILED, outcome: 'fallback' });
    expect(await main.usage.ended(SITE, NOW, 1)).toMatchObject([{ failed: true }]);
  });

  it('are in the order of the conversations page, also when they came at the same moment', async () => {
    const { main } = current();
    await givenSite(main);
    const answered = { outcome: 'answered', answer: 'Da.' } as const;
    for (const [id, ended] of [
      ['b', answered],
      ['c', FAILED],
      ['a', answered],
    ] as const) {
      const visitor = await givenChat(main, id);
      await main.chats.begin(visitor, turnOf('t', { now: NOW }));
      await main.chats.finish({ ...finishOf('t', 'Da.'), ...ended, conversation: id });
    }
    const { entries } = await main.chats.list({ site: SITE }, { limit: 2, now: NOW });
    expect(entries).toMatchObject([{ outcome: 'failed' }, { outcome: 'answered' }]);
    const last = { failed: true };
    const others = [{ failed: false }, { failed: false }];
    expect(await main.usage.ended(SITE, NOW, 3)).toMatchObject([last, ...others]);
    expect(await main.usage.ended(SITE, NOW, 1)).toMatchObject([last]);
  });
}

export function spendingTests(current: Current): void {
  it('is that of the month, and says which limits were reached', async () => {
    const { main, other } = current();
    await givenSite(main);
    const caps = { month: 100, day: 70 };
    const wanted = { site: SITE, caps, now: NOW, by: null };
    const hold = await main.money.hold({ ...wanted, amount: 30, now: NOW - DAY });
    await main.money.settle(must(hold), [costOf('small', 25)]);
    await main.money.hold({ ...wanted, amount: 20 });
    await main.money.hold({ ...wanted, amount: 80 });
    const refusedAt = { month: 100, day: 70 };
    expect(await main.usage.spending(SITE, TODAY)).toStrictEqual({ refusedAt, nanoUsd: 25 });
    const yesterday = await main.usage.spending(SITE, dayOf(NOW - DAY));
    expect(yesterday).toStrictEqual({ refusedAt: { month: 100, day: null }, nanoUsd: 25 });
    const nothing = { refusedAt: { month: null, day: null }, nanoUsd: 0 };
    expect(await main.usage.spending(SITE, dayOf(NOW + DAY))).toStrictEqual(nothing);
    expect(await main.usage.spending('blog', TODAY)).toStrictEqual(nothing);
    expect(await other.usage.spending(SITE, TODAY)).toStrictEqual(nothing);
  });
}

export function aiKeyTests(current: Current): void {
  const kind = { provider: 'openai', ending: '1234', region: 'eu' } as const;
  const key = { ...kind, sealed: 'abc', expected: null };

  it('keeps one key for each provider', async () => {
    const { main, other } = current();
    const owner = await givenOwner(main);
    await main.aiKeys.save(actOf(owner), key);
    await main.aiKeys.save(actOf(owner), { ...key, sealed: 'def', expected: NOW });
    await main.aiKeys.save(actOf(owner), { ...key, provider: 'mistral' });
    expect(await main.aiKeys.sealed()).toStrictEqual({ openai: 'def', mistral: 'abc' });
    expect(await main.aiKeys.list()).toMatchObject([
      { provider: 'mistral' },
      { provider: 'openai', ending: '1234', region: 'eu', author: 'ana', addedAt: NOW },
    ]);
    expect(await other.aiKeys.sealed()).toStrictEqual({});
  });

  it('is changed only by whoever saw the one that is there now', async () => {
    const { main } = current();
    const owner = await givenOwner(main);
    const { aiKeys } = main;
    const nothing = aiKeys.save(actOf(owner), { ...key, expected: NOW });
    await expect(nothing).rejects.toThrow('changed');
    await aiKeys.save(actOf(owner), key);
    const second = aiKeys.save(actOf(owner), { ...key, sealed: 'late' });
    await expect(second).rejects.toThrow('changed');
    const late = aiKeys.save(actOf(owner), { ...key, sealed: 'late', expected: NOW - 1 });
    await expect(late).rejects.toThrow('changed');
    await expect(aiKeys.remove(actOf(owner), 'openai', NOW - 1)).rejects.toThrow('changed');
    expect(await aiKeys.sealed()).toStrictEqual({ openai: 'abc' });
  });

  it('writes down who changed one, and nothing for somebody who may not', async () => {
    const { main } = current();
    const owner = await givenOwner(main);
    const viewer = await givenPerson(main, owner, { id: 'dan', role: 'viewer' });
    await main.aiKeys.save(actOf(owner), key);
    const stranger = main.aiKeys.remove(actOf({ ...viewer, access: 9 }), 'openai', NOW);
    await expect(stranger).rejects.toThrow('not allowed');
    await main.aiKeys.remove(actOf(owner), 'openai', NOW);
    const again = main.aiKeys.remove(actOf(owner), 'openai', NOW);
    await expect(again).rejects.toThrow('not found');
    const { entries } = await main.audit.list(null, 10);
    expect(entries.map(({ action }) => action)).toStrictEqual(
      expect.arrayContaining(['ai-key.added', 'ai-key.removed']),
    );
    expect(entries.filter(({ action }) => action === 'ai-key.removed')).toHaveLength(1);
  });
}
