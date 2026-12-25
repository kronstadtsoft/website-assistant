import { describe, expect, it, vi } from 'vitest';
import type { Answerer } from '../../src/answer/answerer.ts';
import { CHECKER } from '../../src/answer/prompts.ts';
import type { Asked } from '../../src/chat/turn-view.ts';
import { must } from '../../src/shared/must.ts';
import { Trace } from '../../src/trace/trace.ts';
import { everythingIn, fillerTexts, sampleDraft } from '../../testing/index.ts';
import { SITE, TEXT } from '../../testing/shop/shop.ts';
import { HOURS, visit, WHEN } from '../../testing/shop/visitor.ts';

describe('an answer', () => {
  it('comes from the published text, with its source', async () => {
    const visitor = await visit();
    expect(await visitor.ask(WHEN)).toStrictEqual({
      ok: true,
      turn: {
        id: 't',
        question: WHEN,
        outcome: 'answered',
        text: HOURS,
        sources: [{ title: 'Program', url: null }],
        helpful: null,
      },
    });
    expect(await visitor.record()).toMatchObject({
      reason: 'shown',
      prompt: '10',
      trace: must(visitor.traces[0]).id,
      sources: [{ textId: TEXT, revision: 1 }],
      paragraphs: [{ textId: TEXT, about: 'Program', words: HOURS }],
      sentences: [{ text: HOURS, from: [0], check: 'passed', problem: '' }],
    });
  });

  it('is the fallback when no text says it', async () => {
    const visitor = await visit();
    const turn = { outcome: 'fallback', text: null, sources: [] };
    expect(await visitor.ask('Vindeți biciclete electrice?')).toMatchObject({ ok: true, turn });
    expect(await visitor.record()).toMatchObject({ reason: 'not in the texts' });
  });

  it('changes with the text, and is gone with it', async () => {
    const visitor = await visit();
    const { texts } = visitor.shop.staff;
    const body = 'Suntem deschiși vineri între 9:00 și 12:00.';
    await texts.save(TEXT, 1, sampleDraft(body));
    expect(await visitor.ask(WHEN, 'a')).toMatchObject({ turn: { text: HOURS } });
    await texts.publish(TEXT, 1, 2);
    expect(await visitor.ask(WHEN, 'b')).toMatchObject({ turn: { text: body } });
    await texts.publish(TEXT, 2, null);
    expect(await visitor.ask(WHEN, 'c')).toMatchObject({ turn: { outcome: 'fallback' } });
  });

  it('is made once for the same turn, and given again', async () => {
    const visitor = await visit();
    const first = await visitor.ask(WHEN);
    const calls = visitor.model.calls.length;
    expect(await visitor.ask(WHEN)).toStrictEqual(first);
    expect(visitor.model.calls).toHaveLength(calls);
    expect(visitor.traces.map(({ outcome }) => outcome)).toStrictEqual(['answered', 'repeated']);
  });

  it('reads the earlier questions of the chat, with their answers while the texts are public', async () => {
    const visitor = await visit();
    const { texts } = visitor.shop.staff;
    const other = 'other';
    const draft = sampleDraft('Livrăm vineri în toată țara.');
    await visitor.shop.publish(other, draft);
    await visitor.ask(WHEN, 'a');
    await visitor.ask('Livrați vineri?', 'b');
    const asked = visitor.model.calls.find(({ prompt }) => prompt.includes('Livrați'));
    expect(asked?.prompt).not.toContain('behind');
    expect(must(asked).prompt).toContain(HOURS);
    await texts.publish(TEXT, 1, null);
    await visitor.ask('Unde livrați vineri?', 'c');
    const later = visitor.model.calls.find(({ prompt }) => prompt.includes('Unde'));
    // The second answer was written with the first one at hand, so it goes too.
    const left = [
      { question: WHEN, answer: null },
      { question: 'Livrați vineri?', answer: null },
    ];
    expect(must(later).prompt).toContain(`<earlier>\n${JSON.stringify(left)}\n</earlier>`);
  });

  it('knows an earlier question that got no answer', async () => {
    const visitor = await visit();
    await visitor.ask('Vindeți biciclete electrice?', 'a');
    await visitor.ask(WHEN, 'b');
    const written = visitor.model.calls.filter(({ system }) => system !== CHECKER);
    expect(must(written[1]).prompt).toContain('biciclete');
  });

  it('does not read an earlier answer again whose text has a newer revision', async () => {
    const visitor = await visit();
    const { texts } = visitor.shop.staff;
    await visitor.ask(WHEN, 'a');
    await texts.save(TEXT, 1, sampleDraft('Suntem deschiși vineri până la 12:00.'));
    await texts.publish(TEXT, 1, 2);
    await visitor.ask('Unde sunteți vineri?', 'b');
    const later = visitor.model.calls.find(({ prompt }) => prompt.includes('Unde'));
    expect(must(later).prompt).not.toContain(HOURS);
  });

  it('is written from the closest texts when all of them are too long', async () => {
    const visitor = await visit();
    for (const { textId, title, body } of fillerTexts()) {
      await visitor.shop.publish(textId, sampleDraft(body, { title }));
    }
    const asked = await visitor.ask(WHEN);
    expect(asked).toMatchObject({ turn: { text: HOURS } });
    const { reading } = must(visitor.model.calls[0]);
    expect([reading.includes(HOURS), reading.includes('umplutura')]).toStrictEqual([true, false]);
    expect(await visitor.record()).toMatchObject({ texts: 1 });
  });

  it('never stores or sends personal numbers', async () => {
    const visitor = await visit();
    await visitor.ask(`Sunt la 0722 123 456 sau ana@exemplu.test. ${WHEN}`);
    const stored = await everythingIn(visitor.shop.parts.database);
    const all = JSON.stringify([stored, visitor.model.calls, visitor.traces]);
    expect(all).not.toMatch(/0722|ana@exemplu/u);
    expect(all).toContain('[phone]');
    expect(all).toContain('[email]');
  });

  it('leaves a trace without any text of the visitor, the model or the site', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const trace = must(visitor.traces[0]);
    expect(Trace.safeParse(trace).success).toBe(true);
    expect(trace.outcome).toBe('answered');
    expect(trace.spans.map(({ name }) => name)).toStrictEqual([
      'limits',
      'begin',
      'find',
      'open keys',
      'hold money',
      'write',
      'check',
      'settle',
      'finish',
    ]);
    expect(JSON.stringify(trace)).not.toMatch(/deschi|Program|192\.0|example/iu);
  });
});

describe('a conversation', () => {
  it('answers one question at a time', async () => {
    const visitor = await visit();
    const { answerer } = visitor.deps;
    const during: Asked[] = [];
    const slow: Answerer = {
      async answer(...request) {
        during.push(await visitor.ask(WHEN, 't'), await visitor.ask(WHEN, 'u'));
        return answerer.answer(...request);
      },
    };
    expect(await visitor.ask(WHEN, 't', { answerer: slow })).toMatchObject({ ok: true });
    const busy = { ok: false, why: 'busy' };
    expect(during).toStrictEqual([busy, busy]);
    expect(await visitor.turns()).toHaveLength(1);
  });

  it('takes an opinion about an answer, which the visitor and staff see', async () => {
    const visitor = await visit();
    const { chat, caller, shop } = visitor;
    await visitor.ask(WHEN);
    for (const helpful of [true, null, false]) {
      expect(await chat.rate(caller, 't', helpful)).toBe(true);
      expect(await chat.history(caller)).toMatchObject({ turns: [{ helpful }] });
      const { entries } = await shop.staff.conversations.list({ site: SITE });
      expect(entries).toMatchObject([{ helpful }]);
    }
    expect(await chat.rate(caller, 'none', true)).toBe(false);
    expect(await chat.rate({ ...caller, token: 'other' }, 't', true)).toBe(false);
  });

  it('is not opened and takes no question while the site is off', async () => {
    const visitor = await visit();
    await visitor.shop.staff.sites.use(SITE, 0, null);
    const closed = { ok: false, why: 'closed' };
    expect(await visitor.chat.site(SITE)).toBeNull();
    expect(await visitor.chat.open(SITE, 'ro', 'n')).toStrictEqual(closed);
    expect(await visitor.ask(WHEN)).toStrictEqual(closed);
    expect(visitor.model.calls).toStrictEqual([]);
  });

  it('can be read again by its visitor', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const turns = [{ id: 't', question: WHEN, text: HOURS }];
    expect(await visitor.chat.history(visitor.caller)).toMatchObject({ locale: 'ro', turns });
  });

  it('can be deleted by the visitor, and its token stops working', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    await visitor.chat.forget(visitor.caller);
    expect(JSON.stringify(await everythingIn(visitor.shop.parts.database))).not.toContain(WHEN);
    expect(await visitor.chat.history(visitor.caller)).toBeNull();
    expect(await visitor.ask(WHEN)).toStrictEqual({ ok: false, why: 'closed' });
  });

  it('is still there when it could not be deleted, and then can be deleted again', async () => {
    const visitor = await visit();
    const { shop, chat, caller } = visitor;
    await visitor.ask(WHEN);
    vi.spyOn(shop.parts.files.deleted, 'write').mockRejectedValueOnce(new Error('offline'));
    await expect(chat.forget(caller)).rejects.toThrow('offline');
    expect(await chat.history(caller)).not.toBeNull();
    await chat.forget(caller);
    expect(await chat.history(caller)).toBeNull();
    const { chats } = await shop.deletions.all();
    expect(chats.size).toBe(1);
    // Nothing to do, and no reason to tell a visitor anything else.
    await chat.forget(caller);
  });

  it('leaves nothing behind when it is deleted before the first question', async () => {
    const { shop, chat, caller } = await visit();
    await chat.forget(caller);
    expect(await chat.history(caller)).toBeNull();
    const { chats } = await shop.deletions.all();
    expect(chats.size).toBe(0);
  });

  it('belongs to the site that opened it', async () => {
    const { chat, token } = await visit();
    expect(await chat.history({ site: 'blog', token })).toBeNull();
    expect(await chat.history({ site: SITE, token: 'other' })).toBeNull();
    expect(await chat.open('none', 'ro', 'n')).toStrictEqual({ ok: false, why: 'closed' });
    expect(await chat.open('Not a name', 'ro', 'n')).toStrictEqual({ ok: false, why: 'closed' });
  });
});
