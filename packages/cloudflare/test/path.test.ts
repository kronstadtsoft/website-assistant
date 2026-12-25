// The whole path on real Workers: publish, ask, correct, see why, delete, back up, lose the database, restore.
// Each step goes on from the one before.
import {
  byModel,
  type DecisionRecord,
  type Draft,
  type ListedTurn,
  type StoredChat,
  type Use,
} from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import type { Browser } from '@website-assistant/identity/testing/browser';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Demo, publishDemo, readDemo } from '../local/demo.ts';
import { type Installation, startInstallation } from '../testing/installation.ts';
import { openChat, type Visitor } from '../testing/visitor.ts';

const PRICES = 'Prețuri pentru revizie';
const HOW_MUCH = 'Cât costă revizia de bicicletă?';
const GUARANTEE = 'Ce garanție oferim pentru manoperă?';
const SATURDAY = 'Ce program aveți sâmbătă?';
const EVERY_MINUTE = '* * * * *';
const site = 'demo';

describe('the whole path on real Workers', () => {
  let place: Installation;
  let owner: Browser;
  let demo: Demo;
  let texts: Map<string, string>;
  let visitor: Visitor;

  beforeAll(async () => {
    place = await startInstallation();
    owner = await place.newOwner('ana');
    demo = await readDemo();
    texts = await publishDemo(owner, demo);
    visitor = await openChat(place);
  }, 60_000);

  afterAll(async () => place.close());

  function textCalled(title: string): { param: { text: string } } {
    return { param: { text: must(texts.get(title), title) } };
  }

  async function turnsWith(query: { outcome?: 'answered'; text?: string }): Promise<ListedTurn[]> {
    const answer = await owner.panel.sites[':site'].turns.$get({ param: { site }, query });
    const { entries } = await answer.json();
    return entries;
  }

  async function recordOf({ id, conversation }: ListedTurn): Promise<DecisionRecord> {
    const answer = await owner.panel.conversations[':id'].$get({ param: { id: conversation } });
    const chat: StoredChat = await answer.json();
    return must(chat.turns.find((turn) => turn.id === id)?.record);
  }

  async function stepsOf(trace: string): Promise<string[]> {
    const answer = await owner.panel.traces[':id'].$get({ param: { id: trace } });
    const { spans } = answer.ok ? await answer.json() : { spans: [] };
    return spans.map(({ name }) => name);
  }

  async function howMuch(): Promise<string | null> {
    const { text } = await visitor.answerTo(HOW_MUCH);
    return text;
  }

  async function usage(): Promise<Use> {
    const answer = await owner.panel.sites[':site'].usage.$get({ param: { site }, query: {} });
    return answer.json();
  }

  it('a visitor gets an answer with its source', async () => {
    const { outcome, text, sources } = await visitor.answerTo(HOW_MUCH);
    expect(outcome).toBe('answered');
    expect(text).toContain('150 de lei');
    expect(sources).toStrictEqual([{ title: PRICES, url: 'https://example.com/preturi' }]);
  });

  it('an unknown question gets the contact, and nothing invented', async () => {
    expect(await visitor.answerTo('Vindeți trotinete?')).toMatchObject({
      outcome: 'fallback',
      text: null,
      sources: [],
    });
  });

  it('a turn that is sent twice is answered once', async () => {
    const turn = crypto.randomUUID();
    const one = await visitor.ask(GUARANTEE, turn);
    // The shop wants its guarantee shown word for word.
    const { body } = must(demo.texts.find(({ isExact }) => isExact));
    expect(one.json).toMatchObject({ outcome: 'answered', text: body });
    const before = [await turnsWith({}), await usage()];
    const two = await visitor.ask(GUARANTEE, turn);
    expect(two.json).toStrictEqual(one.json);
    expect([await turnsWith({}), await usage()]).toStrictEqual(before);
  });

  it('a correction is live for the next question, once it is published', async () => {
    const text = owner.panel.texts[':text'];
    const old = must(demo.texts.find(({ title }) => title === PRICES));
    const draft: Draft = { ...old, body: 'Revizia de bicicletă costă 175 de lei.' };
    const correct = { ...textCalled(PRICES), json: { expected: 1, draft } };
    expect((await text.$put(correct)).status).toBe(204);
    expect((await text.$put(correct)).status).toBe(409);
    expect(await howMuch()).toContain('150');
    const publish = { ...textCalled(PRICES), json: { expected: 1, revision: 2 } };
    expect((await text.published.$put(publish)).status).toBe(204);
    expect((await text.published.$put(publish)).status).toBe(409);
    expect(await howMuch()).toContain('175');
  });

  it('staff see why it answered that, with every step', async () => {
    const [turn] = await turnsWith({ outcome: 'answered' });
    const record = await recordOf(must(turn));
    expect(record.reason).toBe('shown');
    expect(record.sentences).toHaveLength(1);
    expect(record.sources).toContainEqual(expect.objectContaining({ title: PRICES, revision: 2 }));
    await expect
      .poll(async () => stepsOf(record.trace))
      .toStrictEqual([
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
  });

  it('a text that was taken off is not used any more', async () => {
    const withdraw = { ...textCalled('Garanție'), json: { expected: 1, revision: null } };
    const answer = await owner.panel.texts[':text'].published.$put(withdraw);
    expect(answer.status).toBe(204);
    expect(await visitor.answerTo(GUARANTEE)).toMatchObject({ outcome: 'fallback' });
  });

  it('what the answers cost is counted, to the last bit', async () => {
    const turns = await turnsWith({});
    const records = await Promise.all(turns.map(async (turn) => recordOf(turn)));
    const costs = byModel(records.flatMap((record) => record.costs));
    const sum = must(costs[0]).nanoUsd;
    expect(sum).toBeGreaterThan(5000);
    expect(await usage()).toMatchObject({
      spent: sum,
      models: costs,
      days: [{ nanoUsd: sum }],
    });
  });

  it('after the database is lost, a backup brings back all but the chats deleted since', async () => {
    const other = await openChat(place);
    expect(await other.answerTo(SATURDAY)).toMatchObject({ outcome: 'answered' });
    expect(await turnsWith({ text: 'program' })).toHaveLength(1);
    await owner.panel.backups.$post();
    await place.timer(EVERY_MINUTE);
    const { complete } = await (await owner.panel.backups.$get()).json();
    const { name } = must(complete[0]);
    await other.forget();
    const overData = await owner.panel.backups.restore.$post({ json: { name } });
    expect(overData.status).toBe(409);

    await place.loseDatabase();
    expect(await visitor.ask(HOW_MUCH)).toMatchObject({ status: 410 });
    expect((await owner.panel.sites.$get()).status).toBe(401);

    owner = await place.newOwner('dan');
    expect((await owner.panel.backups.restore.$post({ json: { name } })).status).toBe(204);
    const during = await owner.panel.sites.$post({ json: { id: 'x', settings: demo.settings } });
    expect(await during.json()).toStrictEqual({ error: 'restoring' });
    await place.timer(EVERY_MINUTE);
    const state = await owner.panel.backups.$get();
    expect(await state.json()).toMatchObject({ restoring: null });
  });

  it('after a restore, staff can read the old chats, and nobody can continue them', async () => {
    const turns = await turnsWith({});
    expect(turns.length).toBeGreaterThan(5);
    expect(await turnsWith({ text: 'program' })).toStrictEqual([]);
    expect(await visitor.ask(HOW_MUCH)).toMatchObject({ status: 410 });
  });

  it('after a restore, nothing is public and the limit of the day counts as spent', async () => {
    const closed = await place.chat('GET', '/api/demo');
    expect(closed.status).toBe(410);
    const { spent } = await usage();
    expect(spent).toBeGreaterThanOrEqual(1_000_000_000);

    const [state] = await (await owner.panel.sites.$get()).json();
    const { decided, before } = must(state);
    const param = { site };
    await owner.panel.sites[':site'].version.$put({
      param,
      json: { expected: decided, version: before },
    });
    const caps = { month: 10, day: 10, warnAt: 80 };
    const raised = { expected: decided + 1, settings: { ...demo.settings, caps } };
    await owner.panel.sites[':site'].settings.$put({ param, json: raised });
    const listed = await (await owner.panel.sites[':site'].texts.$get({ param })).json();
    const prices = must(listed.find(({ id }) => id === texts.get(PRICES)));
    await owner.panel.texts[':text'].published.$put({
      ...textCalled(PRICES),
      json: { expected: prices.decided, revision: prices.before },
    });
    // The site is on again, and still nobody goes on with a chat from before.
    expect(await visitor.ask(HOW_MUCH)).toMatchObject({ status: 410 });
    visitor = await openChat(place);
    expect(await howMuch()).toContain('175');
    expect(await visitor.answerTo(SATURDAY)).toMatchObject({ outcome: 'fallback' });
  });
});
