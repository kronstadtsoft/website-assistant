import { describe, expect, it } from 'vitest';
import { CHECKER } from '../../src/answer/prompts.ts';
import { RefusedError } from '../../src/shared/errors.ts';
import { must } from '../../src/shared/must.ts';
import { answererWith, recordedModel, sampleDraft, sampleSettings } from '../../testing/index.ts';
import { openShop, type Shop, SITE, TEXT } from '../../testing/shop/shop.ts';
import { enter, HOURS, scripted, WHEN } from '../../testing/shop/visitor.ts';

const NEW_HOURS = 'Suntem deschiși vineri până la 12:00.';
const ANSWERED = { outcome: 'answered', text: HOURS };

/** What a trial leaves behind. */
async function leftBy({ staff, parts }: Shop, trace: string): Promise<unknown[]> {
  const { entries } = await staff.conversations.list({ site: SITE });
  return [entries.length, await parts.database.traces.get(trace)];
}

describe('a question that staff try', () => {
  it('is answered from what visitors get, and leaves only a trace', async () => {
    const shop = await openShop(HOURS);
    const tried = await shop.staff.texts.ask({ site: SITE, question: WHEN, instead: null });
    expect(tried).toMatchObject({ ...ANSWERED, record: { reason: 'shown', texts: 1 } });
    const { trace } = tried.record;
    expect(await leftBy(shop, trace)).toMatchObject([0, { kind: 'trial', outcome: 'answered' }]);
  });

  it('is answered from the words on the screen, although nobody saved them', async () => {
    const shop = await openShop(HOURS);
    const instead = { id: TEXT, draft: sampleDraft(NEW_HOURS) };
    const tried = await shop.staff.texts.ask({ site: SITE, question: WHEN, instead });
    expect(tried).toMatchObject({
      text: NEW_HOURS,
      record: { texts: 1, sources: [{ textId: TEXT, revision: 0 }] },
    });
    expect(await shop.publicBodies()).toStrictEqual([HOURS]);
  });

  it('can be about a text that is new, or that is only for later', async () => {
    const shop = await openShop(HOURS);
    const draft = sampleDraft('Livrăm gratuit.', { title: 'Livrare', startsAt: 9e12 });
    const instead = { id: 'new', draft };
    const tried = await shop.staff.texts.ask({ site: SITE, question: 'Livrați gratuit?', instead });
    expect(tried).toMatchObject({ text: 'Livrăm gratuit.', record: { texts: 2 } });
  });

  it('gives the same answer as the visitor gets once the text is published', async () => {
    const shop = await openShop('Livrarea costă 8 USD.');
    const draft = sampleDraft('Livrarea costă 5 USD.');
    const question = 'Cât costă livrarea?';
    const instead = { id: 'before-the-other', draft };
    const tried = await shop.staff.texts.ask({ site: SITE, question, instead });
    await shop.publish(instead.id, draft);
    const visitor = await enter(shop);
    const asked = await visitor.ask(question);
    expect(tried.text).toBe(draft.body);
    expect(asked).toMatchObject({ turn: { text: tried.text } });
  });

  it('works while the assistant is off', async () => {
    const shop = await openShop(HOURS);
    await shop.staff.sites.use(SITE, 0, null);
    const tried = await shop.staff.texts.ask({ site: SITE, question: WHEN, instead: null });
    expect(tried).toMatchObject(ANSWERED);
  });

  it('costs money like any other, and is refused when a limit is reached', async () => {
    const shop = await openShop(HOURS);
    const { database, clock } = shop.parts;
    const model = recordedModel(undefined, 100_000_000);
    const paid = shop.with({ answerer: answererWith(model, { database, clock }) });
    const caps = { month: 0.9, day: 0.9, warnAt: 80 };
    await shop.staff.sites.save(SITE, 0, sampleSettings({ caps }));
    const trial = { site: SITE, question: WHEN, instead: null };
    expect(await paid.staff.texts.ask(trial)).toMatchObject(ANSWERED);
    const { spent } = await shop.staff.sites.usage(SITE, null);
    expect(spent).toBe(200_000_000);
    const second = await paid.staff.texts.ask(trial);
    expect(second).toMatchObject({ outcome: 'fallback', record: { reason: 'budget' } });
  });

  it('keeps its answer when its trace cannot be saved', async () => {
    const shop = await openShop(HOURS);
    shop.parts.database.traces.save = async () => {
      throw new Error('offline');
    };
    const tried = await shop.staff.texts.ask({ site: SITE, question: WHEN, instead: null });
    expect(tried).toMatchObject(ANSWERED);
  });

  it('shows the model the texts in the same order as for a visitor', async () => {
    const shop = await openShop(HOURS);
    const draft = sampleDraft('Livrăm gratuit.');
    await shop.publish('zz', draft);
    const model = recordedModel();
    const office = shop.with({ answerer: answererWith(model, shop.parts) });
    const trial = { site: SITE, question: WHEN };
    await office.staff.texts.ask({ ...trial, instead: null });
    await office.staff.texts.ask({ ...trial, instead: { id: TEXT, draft: sampleDraft(HOURS) } });
    const written = model.calls.filter(({ system }) => system !== CHECKER);
    expect(written).toHaveLength(2);
    expect(must(written[1]).reading).toBe(must(written[0]).reading);
  });

  it('spends nothing for somebody who has lost their access', async () => {
    const shop = await openShop(HOURS);
    const dan = await shop.staffAs('editor');
    const [, member] = await shop.staff.people.list();
    await shop.staff.people.remove(must(member).id);
    const trial = { site: SITE, question: WHEN, instead: null };
    await expect(dan.texts.ask(trial)).rejects.toThrow('not allowed');
  });

  it('is sent without personal numbers', async () => {
    const shop = await openShop(HOURS);
    const model = recordedModel(scripted([[{ text: HOURS, from: [2] }]]));
    const office = shop.with({ answerer: answererWith(model, shop.parts) });
    const question = `Sunt la 0722 123 456. ${WHEN}`;
    const tried = await office.staff.texts.ask({ site: SITE, question, instead: null });
    expect(tried).toMatchObject(ANSWERED);
    expect(JSON.stringify(model.calls)).not.toContain('0722');
  });

  it('is refused for a site that does not exist', async () => {
    const { staff } = await openShop();
    const tried = staff.texts.ask({ site: 'none', question: WHEN, instead: null });
    await expect(tried).rejects.toThrow('not found');
  });

  it('leaves nothing behind when access is lost while it is being answered', async () => {
    const shop = await openShop(HOURS);
    const ids = { ...shop.parts.ids, id: () => 'mine' };
    const answer = async (): Promise<never> => {
      throw new RefusedError('not allowed');
    };
    const refused = shop.with({ answerer: { answer }, ids });
    const tried = refused.staff.texts.ask({ site: SITE, question: WHEN, instead: null });
    await expect(tried).rejects.toThrow('not allowed');
    expect(await shop.parts.database.traces.get('mine')).toBeNull();
  });

  it('leaves a trace also when it breaks', async () => {
    const shop = await openShop(HOURS);
    const answer = async (): Promise<never> => {
      throw new TypeError('secret detail');
    };
    const broken = shop.with({
      answerer: { answer },
      ids: { ...shop.parts.ids, id: () => 'mine' },
    });
    const tried = broken.staff.texts.ask({ site: SITE, question: WHEN, instead: null });
    await expect(tried).rejects.toThrow(TypeError);
    const trace = await shop.parts.database.traces.get('mine');
    expect(trace).toMatchObject({ outcome: 'error', spans: [{ fields: { reason: 'TypeError' } }] });
    expect(JSON.stringify(trace)).not.toContain('secret');
  });
});
