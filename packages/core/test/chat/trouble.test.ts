import { memoryDatabase } from '@website-assistant/database/testing';
import { describe, expect, it, vi } from 'vitest';
import type { Answerer } from '../../src/answer/answerer.ts';
import { clerk } from '../../src/answer/demo-model.ts';
import { INTERRUPTED_AFTER } from '../../src/chat/chat-store.ts';
import type { LimitKind } from '../../src/chat/rate-limiter.ts';
import { must } from '../../src/shared/must.ts';
import { answererWith, everythingIn, recordedModel, sampleSettings } from '../../testing/index.ts';
import { openShop, SITE } from '../../testing/shop/shop.ts';
import { enter, HOURS, scripted, visit, WHEN } from '../../testing/shop/visitor.ts';

const UNAVAILABLE = { ok: false, why: 'unavailable' };

describe('when something does not work', () => {
  it('a provider error is not an answer, and the same turn can be sent again', async () => {
    const reply = vi.fn<typeof clerk>(clerk);
    reply.mockImplementationOnce(() => {
      throw new Error('http 500');
    });
    const visitor = await visit(reply);
    expect(await visitor.ask(WHEN)).toStrictEqual(UNAVAILABLE);
    expect(visitor.traces).toMatchObject([{ outcome: 'failed' }]);
    expect(await visitor.chat.history(visitor.caller)).toMatchObject({ turns: [] });
    expect(await visitor.ask(WHEN)).toMatchObject({ ok: true, turn: { outcome: 'answered' } });
    expect(await visitor.turns()).toHaveLength(1);
  });

  it('an error is noted by its name only, and frees the turn', async () => {
    class OfflineError extends Error {
      override name = 'OfflineError';
    }
    const visitor = await visit();
    const { chats } = visitor.deps;
    const finish = vi.fn<typeof chats.finish>(chats.finish);
    finish.mockRejectedValueOnce(new OfflineError('secret detail'));
    const changes = { chats: { ...chats, finish } };
    expect(await visitor.ask(WHEN, 't', changes)).toStrictEqual(UNAVAILABLE);
    expect(visitor.traces).toMatchObject([{ outcome: 'error' }]);
    const step = must(visitor.traces[0]).spans.find(({ name }) => name === 'finish');
    expect(step).toMatchObject({ ok: false, fields: { reason: 'OfflineError' } });
    expect(JSON.stringify(visitor.traces)).not.toContain('secret');
    expect(await visitor.ask(WHEN)).toMatchObject({ ok: true });
  });

  it('an error between two steps is noted too', async () => {
    const visitor = await visit();
    const answer = async (): Promise<never> => {
      throw new TypeError('secret detail');
    };
    expect(await visitor.ask(WHEN, 't', { answerer: { answer } })).toStrictEqual(UNAVAILABLE);
    const failure = must(visitor.traces[0]).spans.find(({ name }) => name === 'failure');
    expect(failure).toMatchObject({ ok: false, fields: { reason: 'TypeError' } });
  });

  it('whoever comes back too late does not get the answer to another question', async () => {
    const visitor = await visit();
    const { answerer } = visitor.deps;
    const { clock } = visitor.shop.parts;
    const late: Answerer = {
      async answer(...request) {
        clock.at += INTERRUPTED_AFTER;
        await visitor.ask('Unde sunteți?');
        return answerer.answer(...request);
      },
    };
    const closed = { ok: false, why: 'closed' };
    expect(await visitor.ask(WHEN, 't', { answerer: late })).toStrictEqual(closed);
    expect(await visitor.turns()).toMatchObject([{ question: 'Unde sunteți?' }]);
  });

  it('an answer is not lost when its cost cannot be noted, and then counts in full', async () => {
    const visitor = await visit();
    const { parts, staff } = visitor.shop;
    const { money } = parts.database;
    const settle = vi.fn<typeof money.settle>().mockRejectedValue(new Error('offline'));
    const answering = { money: { ...money, settle } };
    expect(await visitor.ask(WHEN, 't', { answering })).toMatchObject({ ok: true });
    const step = { name: 'settle', ok: false };
    expect(must(visitor.traces[0]).spans).toContainEqual(expect.objectContaining(step));
    // Each of the 8 calls that an answer can take costs at most 1.
    const { spent } = await staff.sites.usage(SITE, null);
    expect(spent).toBe(8);
  });

  it('a deleted conversation does not come back with a late answer', async () => {
    const visitor = await visit();
    const { answerer } = visitor.deps;
    const late: Answerer = {
      async answer(...request) {
        await visitor.chat.forget(visitor.caller);
        return answerer.answer(...request);
      },
    };
    const deleted = { ok: false, why: 'deleted' };
    expect(await visitor.ask(WHEN, 't', { answerer: late })).toStrictEqual(deleted);
    expect(JSON.stringify(await everythingIn(visitor.shop.parts.database))).not.toContain(WHEN);
  });
});

describe('the limits', () => {
  it('refuse empty and very long questions before anything is stored', async () => {
    const visitor = await visit();
    expect(await visitor.ask(' \u200B ')).toStrictEqual({ ok: false, why: 'empty' });
    expect(await visitor.ask('a'.repeat(1001))).toStrictEqual({ ok: false, why: 'too long' });
    expect(await visitor.turns()).toStrictEqual([]);
    expect(visitor.traces).toStrictEqual([]);
  });

  it.each<LimitKind>(['conversation', 'network'])(
    'by %s cost nothing and store nothing when they refuse a question',
    async (reached) => {
      const limiter = { allow: async (kind: LimitKind) => kind !== reached };
      const visitor = await visit(clerk, { limiter });
      expect(await visitor.ask(WHEN)).toStrictEqual({ ok: false, why: 'too many' });
      expect(visitor.model.calls).toStrictEqual([]);
      expect(await visitor.turns()).toStrictEqual([]);
      expect(visitor.traces).toStrictEqual([]);
    },
  );

  it('refuse the opening of too many conversations', async () => {
    const allow = vi.fn<(kind: LimitKind, key: string) => Promise<boolean>>(async () => true);
    const { chat } = await visit(clerk, { limiter: { allow } });
    allow.mockResolvedValueOnce(false);
    expect(await chat.open(SITE, 'ro', 'n')).toStrictEqual({ ok: false, why: 'too many' });
    expect(allow.mock.calls.map(([kind]) => kind)).toStrictEqual(['opening', 'opening']);
  });

  it('allow 4 calls to the database for a new answer of any length', async () => {
    const sentences = Array.from({ length: 6 }, () => ({ text: HOURS, from: [2] }));
    const sql = await memoryDatabase();
    const visitor = await enter(await openShop(HOURS, sql), scripted([sentences]));
    const [read, write] = [vi.spyOn(sql, 'read'), vi.spyOn(sql, 'write')];
    expect(await visitor.ask(WHEN)).toMatchObject({ ok: true });
    // To begin the turn, to hold the money, to settle it and to finish the turn.
    expect([read.mock.calls.length, write.mock.calls.length]).toStrictEqual([0, 4]);
  });

  it.each([
    ['budget', 0, { month: 5, day: 0.7 }],
    ['budget', 0, { month: 0.7, day: 5 }],
    ['shown', 2, { month: 0.8, day: 0.8 }],
  ])(
    'of money are for the whole answer: "%s" after %i calls under %o',
    async (reason, calls, caps) => {
      const visitor = await visit();
      const settings = sampleSettings({ caps: { ...caps, warnAt: 80 } });
      await visitor.shop.staff.sites.save(SITE, 0, settings);
      // The 8 calls that an answer can take would cost 0.80 dollars.
      const model = recordedModel(clerk, 100_000_000);
      const answerer = answererWith(model, visitor.shop.parts);
      expect(await visitor.ask(WHEN, 't', { answerer })).toMatchObject({ ok: true });
      expect(await visitor.record()).toMatchObject({ reason });
      expect(model.calls).toHaveLength(calls);
    },
  );
});
