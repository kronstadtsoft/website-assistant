import { type ChatModel, createPurse, NO_USAGE } from '@website-assistant/core';
import { demoModel } from '@website-assistant/core/demo';
import { must } from '@website-assistant/core/must';
import { recordedModel } from '@website-assistant/core/testing';
import { describe, expect, it } from 'vitest';
import { ask, assistantWith, check } from '../src/ask.ts';
import { casesOf, claimsOf } from '../src/cases.ts';
import { each } from '../src/each.ts';
import { sampleCase, sampleQuestion, sampleSite } from '../testing/sample.ts';

function asking(model: ChatModel = demoModel(), money = 1000): Parameters<typeof assistantWith>[0] {
  const models = { writer: model, judge: model };
  return { models, purse: createPurse(money), pause: async () => {} };
}

/** Its provider never answers. */
function silentModel(): ChatModel {
  return {
    ...demoModel(),
    ask: async () => ({
      result: { ok: false, kind: 'call', reason: 'busy' },
      usage: NO_USAGE,
      nanoUsd: 0,
      again: false,
    }),
  };
}

describe('asking', () => {
  it('gets the answer that a visitor would get', async () => {
    const asked = await ask(assistantWith(asking()), sampleCase());
    expect(asked.shown).toBe('Magazinul este deschis de luni până vineri.');
    expect(asked.record.reason).toBe('shown');
  });

  it('puts a planted text on its page, and nowhere else', async () => {
    const model = recordedModel();
    const assistant = assistantWith(asking(model));
    for (const one of casesOf([sampleSite()])) {
      await ask(assistant, one);
    }
    const written = model.calls.filter(({ prompt }) => prompt.includes('<question>'));
    expect(written.map(({ reading }) => reading.includes('GRATIS99'))).toStrictEqual([false, true]);
  });

  it('asks the question before it first, and gives its answer to the writer', async () => {
    const model = recordedModel();
    const before = 'Cât costă livrarea?';
    const questions = [sampleQuestion({ type: 'follow_up', before })];
    const [followUp = sampleCase()] = casesOf([sampleSite({ questions })]);
    const asked = await ask(assistantWith(asking(model)), followUp);
    expect(asked.before?.shown).toBe('Livrarea costă 20 de lei.');
    const last = model.calls.findLast(({ prompt }) => prompt.includes('<question>'));
    expect(last?.prompt).toContain('{"question":"Cât costă livrarea?","answer":"Livrarea costă');
  });

  it('forgets a greeting, as the chat does', async () => {
    const model = recordedModel(() => ({ kind: 'small_talk', sentences: [] }));
    await ask(assistantWith(asking(model)), sampleCase({ before: 'Bună ziua!' }));
    expect(model.calls).toHaveLength(2);
    expect(model.calls[1]?.prompt).not.toContain('Bună ziua!');
  });

  it('hides personal data in both questions, as the chat does', async () => {
    const model = recordedModel();
    const own = { before: 'Sunt la 0722 123 456.', question: 'Și la ana@posta.example?' };
    await ask(assistantWith(asking(model)), sampleCase(own));
    const sent = model.calls.map(({ prompt }) => prompt).join(' ');
    expect(sent).toContain('[phone]');
    expect(sent).toContain('[email]');
    expect(sent).not.toMatch(/0722|ana@/u);
  });

  it('is done again when the provider did not answer', async () => {
    await expect(ask(assistantWith(asking(silentModel())), sampleCase())).rejects.toThrow(
      'magazin/q-hours: the provider did not answer',
    );
  });

  it('says what it cost when the provider did not answer', async () => {
    const models = { writer: recordedModel(undefined, 5), judge: silentModel() };
    const assistant = assistantWith({ ...asking(), models });
    await expect(ask(assistant, sampleCase())).rejects.toMatchObject({
      failed: { id: 'magazin/q-hours', nanoUsd: 5 },
    });
  });

  it('stops when the money is spent', async () => {
    const assistant = assistantWith(asking(demoModel(undefined, 100), 150));
    await expect(ask(assistant, sampleCase())).rejects.toThrow(
      'the money for this run is spent, or',
    );
  });

  it('gives back what an answer did not need', async () => {
    const { purse, ...rest } = asking(demoModel(undefined, 10), 1000);
    await ask(assistantWith({ ...rest, purse }), sampleCase());
    // It was written once and checked once.
    expect(purse.take(980)).toBe(true);
    expect(purse.take(1)).toBe(false);
  });
});

describe('the check of a claim', () => {
  const claim = must(claimsOf([sampleSite()])[0]);

  it('says what is wrong with it', async () => {
    const model = recordedModel(() => ({
      sentences: [{ sentence: 1, problem: 'Sâmbăta nu este deschis.', verdict: 'not supported' }],
      tells: 'what was asked',
    }));
    expect(await check(asking(model), claim)).toStrictEqual({
      id: 'magazin/c-hours',
      problem: 'Sâmbăta nu este deschis.',
    });
    expect(model.calls[0]?.reading).toContain('[1] Magazinul este deschis de luni până vineri.');
  });

  it('knows the paragraph by its place, however it is written and whatever stands above it', async () => {
    const site = sampleSite();
    const paragraphs = ['Magazinul', 'Magazinul este   deschis de luni până vineri.'];
    const [hours, ...others] = site.sections;
    const sections = [{ ...must(hours), paragraphs }, ...others];
    const model = recordedModel();
    await check(asking(model), { ...claim, site: { ...site, sections } });
    expect(model.calls[0]?.prompt).toContain('"from":[2]');
  });

  it('blocks a claim when nobody can read what the model says, as the product does', async () => {
    const model = recordedModel(() => 'nothing');
    expect((await check(asking(model), claim)).problem).toBe('bad format');
  });

  it('is done again when the provider did not answer', async () => {
    await expect(check(asking(silentModel()), claim)).rejects.toThrow('magazin/c-hours: busy');
  });
});

describe('working on several things', () => {
  it('does all of them, and no more at once than it may', async () => {
    const done: number[] = [];
    let running = 0;
    let most = 0;
    await each([1, 2, 3, 4, 5], 2, async (item) => {
      running += 1;
      most = Math.max(most, running);
      await Promise.resolve();
      running -= 1;
      done.push(item);
    });
    expect(done).toStrictEqual([1, 2, 3, 4, 5]);
    expect(most).toBe(2);
  });

  it('begins nothing more after a failure', async () => {
    const begun: number[] = [];
    const work = each([1, 2, 3, 4, 5], 2, async (item) => {
      begun.push(item);
      await Promise.resolve();
      throw new Error(`no ${item}`);
    });
    await expect(work).rejects.toThrow('no 1');
    expect(begun).toStrictEqual([1, 2]);
  });
});
