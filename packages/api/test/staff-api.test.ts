import { REASONS } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { sampleDraft } from '@website-assistant/core/testing';
import { SITE, TEXT } from '@website-assistant/core/testing/shop/shop';
import { WHEN } from '@website-assistant/core/testing/shop/visitor';
import { describe, expect, it } from 'vitest';
import { FROM_US, openPanel } from './panel.ts';

describe('who may come in', () => {
  it('nobody who is not signed in', async () => {
    const { send, client, who } = await openPanel();
    who.person = null;
    const session = await client.session.$get();
    expect(await session.json()).toStrictEqual({ person: null, company: null, rights: [] });
    const paths = ['/sites', '/texts/1', '/people', '/audit', '/backups', '/nothing'];
    const answers = await Promise.all(paths.map(async (path) => send(path)));
    expect(answers.map(({ status }) => status)).toStrictEqual(paths.map(() => 401));
  });

  it('nobody through a page that was opened for somebody else', async () => {
    const { send, who } = await openPanel();
    const { id } = must(who.person);
    const mine = await send('/sites', { headers: { 'x-person': id } });
    const theirs = await send('/sites', { headers: { 'x-person': 'somebody else' } });
    expect([mine.status, theirs.status]).toStrictEqual([200, 401]);
    expect(await theirs.json()).toStrictEqual({ error: 'sign in' });
  });

  it.each(['https://panel.example.evil', 'http://panel.example', 'null', ''])(
    'nobody who changes something from a page at %s',
    async (origin) => {
      const { send, guest } = await openPanel();
      const headers = { ...FROM_US, origin };
      const body = JSON.stringify({ expected: 1, revision: null });
      const answers = await Promise.all([
        send(`/texts/${TEXT}/published`, { method: 'PUT', headers, body }),
        send('/auth/passkey', { method: 'POST', headers }),
      ]);
      expect(answers.map(({ status }) => status)).toStrictEqual([403, 403]);
      expect(await guest.shop.publicBodies()).toHaveLength(1);
    },
  );

  it('whoever the identity lets in, unless they try too often', async () => {
    let tries = 0;
    const mayTry = async (): Promise<boolean> => {
      tries += 1;
      return tries < 2;
    };
    const { send, client } = await openPanel('owner', { mayTry });
    const trying = { method: 'POST', headers: FROM_US };
    const first = await send('/auth/passkey', trying);
    expect(await first.text()).toBe('entrance');
    const second = await send('/auth/passkey', trying);
    expect(second.status).toBe(429);
    expect(await second.json()).toStrictEqual({ error: 'too many tries' });
    const leaving = await send('/auth/own/sign-out', trying);
    expect(await leaving.text()).toBe('own');
    expect((await client.sites.$get()).status).toBe(200);
    expect(tries).toBe(2);
  });
});

describe('the requests of the panel', () => {
  it('write, publish, correct and withdraw a text', async () => {
    const { client, guest, who } = await openPanel();
    const site = { site: SITE };
    const id = crypto.randomUUID();
    const create = { param: site, json: { id, draft: sampleDraft('a') } };
    const made = await client.sites[':site'].texts.$post(create);
    expect(made.status).toBe(201);
    expect(await made.json()).toMatchObject({
      text: { id, published: null, latest: 1, decided: 0 },
      revisions: [{ ...sampleDraft('a'), number: 1, author: must(who.person).name }],
    });
    expect((await client.sites[':site'].texts.$post(create)).status).toBe(409);
    const param = { text: id };
    const text = client.texts[':text'];
    const publish = { param, json: { expected: 0, revision: 1 } };
    expect((await text.published.$put(publish)).status).toBe(204);
    const correct = { param, json: { expected: 1, draft: sampleDraft('b') } };
    expect((await text.$put(correct)).status).toBe(204);
    expect((await text.$put(correct)).status).toBe(409);
    expect((await text.published.$put(publish)).status).toBe(409);
    expect(await guest.shop.publicBodies()).toContain('a');
    const withdraw = { param, json: { expected: 1, revision: null } };
    expect((await text.published.$put(withdraw)).status).toBe(204);
    expect(await guest.shop.publicBodies()).not.toContain('a');
    const read = await text.$get({ param });
    expect(await read.json()).toMatchObject({ text: { published: null, latest: 2 } });
    const list = await client.sites[':site'].texts.$get({ param: site });
    expect(await list.json()).toHaveLength(2);
  });

  it('try a question before the text is published', async () => {
    const { client, guest } = await openPanel('editor');
    const site = client.sites[':site'];
    const instead = { id: crypto.randomUUID(), draft: sampleDraft('Livrăm gratuit.') };
    const json = { question: 'Livrați gratuit?', instead };
    const tried = await site.trials.$post({ param: { site: SITE }, json });
    expect(await tried.json()).toMatchObject({ outcome: 'answered', text: 'Livrăm gratuit.' });
    expect(await guest.shop.publicBodies()).toHaveLength(1);
    const long = { question: 'a'.repeat(1001), instead: null };
    expect((await site.trials.$post({ param: { site: SITE }, json: long })).status).toBe(400);
  });

  it('show the alerts, send one to see whether it arrives, and stop my own', async () => {
    const { client } = await openPanel('administrator');
    expect((await client.alerts.test.$post()).status).toBe(204);
    expect((await client.alerts.mine.$put({ json: { wanted: false } })).status).toBe(204);
    const state = await client.alerts.$get();
    expect(await state.json()).toMatchObject({
      channels: { email: false, webhook: false },
      wanted: false,
      newest: [{ kind: 'test', deliveries: [] }],
    });
    const editor = await openPanel('editor');
    expect((await editor.client.alerts.$get()).status).toBe(403);
  });

  it('find a question, show why it was answered, and delete the chat', async () => {
    const { client, guest } = await openPanel();
    await guest.ask(WHEN, 'a');
    await guest.ask('Bună!', 'b');
    const { turns } = client.sites[':site'];
    const param = { site: SITE };
    const found = await turns.$get({ param, query: { outcome: 'answered', text: 'vineri' } });
    const { entries } = await found.json();
    const turn = must(entries[0]);
    expect(turn).toMatchObject({ id: 'a', question: WHEN });
    const older = await turns.$get({
      param,
      query: { at: String(turn.startedAt), id: `${turn.conversation} a` },
    });
    expect(await older.json()).toStrictEqual({ entries: [], next: null });

    const taken = await client.sites[':site'].exports.$post({
      param,
      query: { conversation: turn.conversation, outcome: 'answered' },
    });
    expect(await taken.json()).toStrictEqual({ entries: [turn], next: null });

    const trace = must(guest.traces[0]);
    await guest.shop.parts.database.traces.save(trace);
    const why = await client.traces[':id'].$get({ param: { id: trace.id } });
    expect(await why.json()).toMatchObject({ kind: 'answer', site: SITE });

    const conversation = { param: { id: turn.conversation } };
    const chat = await client.conversations[':id'].$get(conversation);
    expect(await chat.json()).toMatchObject({ conversation: { site: SITE }, turns: [{}, {}] });
    const deleted = await client.conversations[':id'].$delete(conversation);
    expect(deleted.status).toBe(204);
    expect(await guest.turns()).toStrictEqual([]);
  });

  it('invite, change, reset and remove a person, and tell it in the audit log', async () => {
    const { client } = await openPanel();
    const dan = { name: 'Dan', email: 'dan@example.test', role: 'viewer' } as const;
    const invited = await client.people.$post({ json: dan });
    expect(invited.status).toBe(201);
    const { id, token } = await invited.json();
    expect(token).toMatch(/./u);
    expect((await client.people.$post({ json: dan })).status).toBe(409);

    const param = { person: id };
    const person = client.people[':person'];
    const access = async (): Promise<number> => {
      const list = await client.people.$get();
      const members = await list.json();
      return must(members.find((one) => one.id === id)).access;
    };
    const change = { param, json: { expected: await access(), role: 'editor' } } as const;
    expect((await person.role.$put(change)).status).toBe(204);
    expect((await person.role.$put(change)).status).toBe(409);
    const reset = await person.reset.$post({ param, json: { expected: await access() } });
    expect(reset.status).toBe(201);
    expect((await person.$delete({ param })).status).toBe(204);

    const audit = await client.audit.$get({ query: {} });
    const { entries } = await audit.json();
    const actions = entries.filter(({ target }) => target?.id === id).map(({ action }) => action);
    expect(actions.toSorted()).toStrictEqual([
      'person.invited',
      'person.removed',
      'person.reset',
      'person.role',
    ]);
  });

  it('say where visitors get the chat', async () => {
    const { client } = await openPanel('viewer');
    const answer = await client.installation.$get();
    expect(await answer.json()).toStrictEqual({ chatOrigin: 'https://chat.example' });
  });

  it('ask for a backup, and never restore one over what is there', async () => {
    const { client, guest } = await openPanel();
    expect((await client.backups.$post()).status).toBe(204);
    while ((await guest.shop.office.backups.work()) !== 0) {
      // The timer does this in pieces.
    }
    const list = await client.backups.$get();
    const { complete } = await list.json();
    const { name } = must(complete[0]);
    const refused = await client.backups.restore.$post({ json: { name } });
    expect(refused.status).toBe(409);
    const param = { restore: 'none' };
    const nothing = await client.backups.restore[':restore'].$delete({ param });
    expect(nothing.status).toBe(404);
  });
});

describe('the questions with some reasons', () => {
  const path = `/sites/${SITE}/turns?reason=`;

  it('are found by any of them, also when one is named twice', async () => {
    const { send, guest } = await openPanel();
    await guest.ask(WHEN, 'a');
    await guest.ask('Bună!', 'b');
    const answer = await send(`${path}shown&reason=shown&reason=no+texts`);
    expect(await answer.json()).toMatchObject({ entries: [{ id: 'a' }], next: null });
  });

  it.each([
    ['one that does not exist', 'no+texts&reason=no+key'],
    ['more than there are', REASONS.map(() => 'shown&reason=shown').join('&reason=')],
  ])('are not looked for with %s', async (_name, reasons) => {
    const { send } = await openPanel();
    expect((await send(`${path}${reasons}`)).status).toBe(400);
  });
});

describe('a request that cannot be carried out', () => {
  it('says where the mistake is, not what was written', async () => {
    const { client } = await openPanel();
    const draft = sampleDraft('x', { title: '', url: 'ftp://x' });
    const json = { id: crypto.randomUUID(), draft };
    const refused = await client.sites[':site'].texts.$post({ param: { site: SITE }, json });
    expect(refused.status).toBe(400);
    const issues = [{ path: 'draft.title' }, { path: 'draft.url' }];
    expect(await refused.json()).toMatchObject({ error: 'not valid', issues });
  });

  it('is refused for a role that may not do it, and for what is not there', async () => {
    const { client, failures } = await openPanel('viewer');
    const refused = await client.backups.$get();
    expect(refused.status).toBe(403);
    const missing = await client.texts[':text'].$get({ param: { text: 'none' } });
    expect(missing.status).toBe(404);
    expect(failures).toStrictEqual([]);
  });

  it.each([
    ['is not JSON', '{', 400],
    ['is empty', '', 400],
    ['is too large', JSON.stringify('x'.repeat(300_000)), 413],
  ])('is refused when it %s', async (_name, body, status) => {
    const { send } = await openPanel();
    const refused = await send('/sites', { method: 'POST', headers: FROM_US, body });
    expect(refused.status).toBe(status);
  });

  it('is refused when it does not say that it is JSON', async () => {
    const { send } = await openPanel();
    const headers = { origin: FROM_US.origin, 'content-type': 'text/plain' };
    const refused = await send('/sites', { method: 'POST', headers, body: '{}' });
    expect(refused.status).toBe(400);
  });

  it.each(['?at=', '?at=x&id=a', '?at=-1&id=a', '?at=1&at=2&id=a'])(
    'is refused when it asks for the page %s',
    async (page) => {
      const { send } = await openPanel();
      expect((await send(`/audit${page}`)).status).toBe(400);
    },
  );

  it('is noted when the fault is ours, and says nothing about it', async () => {
    const error = new Error('secret address');
    const staffFor = (): never => {
      throw error;
    };
    const { client, failures } = await openPanel('owner', { staffFor });
    const failed = await client.sites.$get();
    expect(failed.status).toBe(503);
    expect(await failed.json()).toStrictEqual({ error: 'unavailable' });
    expect(failures).toStrictEqual([error]);
  });

  it('is never kept by the browser, whatever the answer is', async () => {
    const { send } = await openPanel();
    const answers = await Promise.all(
      ['/sites', '/nothing', '/texts/none'].map(async (path) => send(path)),
    );
    expect(answers.map(({ status }) => status)).toStrictEqual([200, 404, 404]);
    expect(answers.map(({ headers }) => headers.get('cache-control'))).toStrictEqual([
      'no-store',
      'no-store',
      'no-store',
    ]);
  });
});
