import { expect, it } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import { everythingIn } from '../everything.ts';
import { sampleDraft, sampleSettings } from '../samples.ts';
import {
  actOf,
  type Current,
  conversationOf,
  FIRST,
  givenChat,
  givenSite,
  givenText,
  JOB,
  joins,
  linkOf,
  NOW,
  ownActOf,
  passkeyOf,
  publicTexts,
  SITE,
  sessionOf,
  spentIn,
  turnOf,
} from './given.ts';
import {
  beginsRestore,
  deleted,
  givenEva,
  givenInstallation,
  loadsInto,
  RUN,
  restore,
  restored,
  SEALED,
} from './given-backup.ts';

export function backupTests(current: Current): void {
  it('gives back what there was, with nothing public and nobody inside', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    await restored(main, other);

    expect(await other.sites.list()).toMatchObject([{ version: null, before: 1, latest: 1 }]);
    expect(await other.sites.current(SITE)).toBeNull();
    expect(await other.texts.list(SITE)).toMatchObject([{ published: null, before: 1 }]);
    expect(await other.chats.read('c', NOW)).toStrictEqual(await main.chats.read('c', NOW));
    expect(await spentIn(other)).toBe(30);
    const people = await other.people.list();
    expect(people.map(({ id, admitted, access }) => ({ id, admitted, access }))).toStrictEqual([
      { id: 'ana', admitted: false, access: 2 },
      { id: 'dan', admitted: false, access: 2 },
      { id: 'eva', admitted: true, access: 1 },
    ]);
    const { entries } = await other.audit.list(null, 100);
    const { entries: before } = await main.audit.list(null, 100);
    expect(entries).toStrictEqual(expect.arrayContaining(before));
  });

  it('leaves the AI keys where they are', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    expect(await main.aiKeys.sealed()).toStrictEqual({ openai: SEALED });
    expect(JSON.stringify(await everythingIn(main))).not.toContain(SEALED);
    await restored(main, other);
    expect(await other.aiKeys.list()).toStrictEqual([]);
  });

  it('nobody goes on with a chat from before, also after the site is on again', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    const eva = await restored(main, other);
    await other.sites.use(actOf(eva), { id: SITE, version: 1, expected: 0 });
    const visitor = { site: SITE, tokenHash: 'hash-c' };
    expect(await other.chats.ofVisitor(visitor, NOW)).toBeNull();
    expect(await other.chats.begin(visitor, turnOf('u'))).toStrictEqual({ state: 'closed' });
    expect(await other.chats.read('c', NOW)).toMatchObject({ turns: [{ id: 't' }] });
  });

  it('shows the settings and the text that were in use, not the newest ones', async () => {
    const { main, other } = current();
    const ana = await givenInstallation(main);
    const settings = sampleSettings({ name: 'Nou' });
    await main.sites.save(actOf(ana), { id: SITE, expected: 0, settings });
    await main.sites.use(actOf(ana), { id: SITE, version: 1, expected: 1 });
    await main.texts.save(actOf(ana), { id: 'a', expected: 1, draft: sampleDraft('new') });
    await main.texts.save(actOf(ana), { id: 'a', expected: 2, draft: sampleDraft('newer') });
    const eva = await restored(main, other);

    const before = { version: null, latest: 2, before: 1, shown: 1, settings: sampleSettings() };
    expect(await other.sites.list()).toMatchObject([before]);
    const { revisions } = must(await other.texts.read('a', 1));
    expect(revisions.map(({ number }) => number)).toStrictEqual([3, 1]);
    // What somebody saves now is what they want to turn on.
    await other.sites.save(actOf(eva), { id: SITE, expected: 2, settings });
    expect(await other.sites.list()).toMatchObject([{ before: 3, shown: 3, settings }]);
  });

  it('gives back an installation that nobody has asked anything yet', async () => {
    const { main, other } = current();
    await givenSite(main);
    await restored(main, other);
    expect(await other.sites.list()).toMatchObject([{ id: SITE, before: 1 }]);
    expect(await other.texts.list(SITE)).toStrictEqual([]);
  });

  it('a person can put everything back as it was, and let the others in again', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    const eva = await restored(main, other);

    await other.sites.use(actOf(eva), { id: SITE, version: 1, expected: 0 });
    await other.texts.publish(actOf(eva), { id: 'a', revision: 1, expected: 1 });
    expect(await publicTexts(other)).toHaveLength(1);
    await other.people.reset(actOf(eva), { id: 'dan', expected: 2, link: linkOf('back') });
    const who = { person: { id: 'dan', name: 'dan' }, linkHash: 'link-back' };
    await other.signIn.join(who, passkeyOf('back'), sessionOf('back'));
    expect(await other.signIn.session('token-back', NOW)).toMatchObject({
      person: { id: 'dan', role: 'editor' },
    });
  });

  it.each(['ana', 'ana-again'])(
    'somebody with the same address who is here already stays as they are: %s',
    async (id) => {
      const { main, other } = current();
      await givenInstallation(main);
      const ana = { id, name: 'Ana', email: 'ana@example.test' };
      await other.people.addOwner({ ...ana, link: linkOf(id) }, NOW);
      const eva = await joins(other, ana, id);
      await restore(main, other, { eva });
      await other.backup.endRestore(RUN, []);
      expect(await other.people.list()).toMatchObject([
        { ...ana, admitted: true, access: 1 },
        { id: 'dan', admitted: false },
      ]);
      expect(await other.signIn.session(`token-${id}`, NOW)).toMatchObject({ person: eva });
    },
  );

  it('leaves out chats that were deleted or are past their date, with their questions', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    await givenChat(main, 'd');
    const eva = await givenEva(other);
    await restore(main, other, { eva, but: deleted({ chats: ['c'] }) });
    expect(await other.chats.read('c', NOW)).toBeNull();
    expect(await other.chats.read('d', NOW)).not.toBeNull();
    expect(await other.chats.list({ site: SITE }, FIRST)).toStrictEqual({
      entries: [],
      next: null,
    });
    await other.backup.giveUp(actOf(eva), JOB.id);
    await restore(main, other, { eva, but: deleted({}, NOW + DAY) });
    expect(await other.chats.read('d', NOW)).toBeNull();
  });

  it('leaves out a site that was deleted, with all that belongs to it, and no other one', async () => {
    const { main, other } = current();
    const ana = await givenInstallation(main);
    await main.sites.create(actOf(ana), { id: 'b', settings: sampleSettings() });
    const eva = await givenEva(other);
    const but = deleted({ sites: [SITE] });
    await restore(main, other, { eva, but });
    await other.backup.endRestore(RUN, []);
    expect(await other.sites.list()).toMatchObject([{ id: 'b' }]);
    const left = (await everythingIn(other)).filter(({ table }) => table !== 'audit');
    expect(JSON.stringify(left)).not.toContain(`"${SITE}"`);
  });

  it('leaves out what was added while the backup was made, so that work can go on', async () => {
    const { main, other } = current();
    const ana = await givenInstallation(main);
    const early = await everythingIn(main);
    await main.sites.save(actOf(ana), { id: SITE, expected: 0, settings: sampleSettings() });
    await main.texts.save(actOf(ana), { id: 'a', expected: 1, draft: sampleDraft('late') });
    await givenText(main, ana, { id: 'late' });
    await main.sites.create(actOf(ana), { id: 'late', settings: sampleSettings() });
    await main.chats.open({ ...conversationOf('late'), site: 'late' }, 'hash-late');
    const late = await everythingIn(main);

    const eva = await givenEva(other);
    await beginsRestore(other, eva);
    // The sites were read before the changes, and what belongs to them after.
    const read = early.filter(({ table }) => ['site', 'site_text'].includes(table));
    const rest = late.slice(1).filter(({ table }) => table !== 'site_text');
    await loadsInto(other, [...read, ...rest]);
    await other.backup.endRestore(RUN, []);
    expect(await other.sites.list()).toMatchObject([{ id: SITE, latest: 1 }]);
    expect(await other.chats.read('late', NOW)).toBeNull();
    await other.sites.save(actOf(eva), { id: SITE, expected: 0, settings: sampleSettings() });
    await other.texts.save(actOf(eva), { id: 'a', expected: 1, draft: sampleDraft('new') });
    const { revisions } = must(await other.texts.read('a', 5));
    expect(revisions.map(({ body }) => body)).toStrictEqual(['new', 'x']);
  });

  it('leaves out questions that nobody answers any more', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    await main.chats.begin({ site: SITE, tokenHash: 'hash-c' }, turnOf('waiting'));
    await restored(main, other);
    expect(await other.chats.read('c', NOW)).toMatchObject({ turns: [{ id: 't' }] });
  });

  it('leaves out what was counted for a site that the backup does not have', async () => {
    const { main, other } = current();
    const ana = await givenInstallation(main);
    const [sites] = await everythingIn(main);
    await main.sites.create(actOf(ana), { id: 'late', settings: sampleSettings() });
    await main.money.hold({
      site: 'late',
      amount: 5,
      caps: { month: 100, day: 40 },
      now: NOW,
      by: null,
    });
    const [, ...rest] = await everythingIn(main);
    await beginsRestore(other, await givenEva(other));
    await loadsInto(other, [must(sites), ...rest]);
    await other.backup.endRestore(RUN, []);
    expect(await spentIn(other, NOW, 'late')).toBe(0);
    expect(await spentIn(other)).toBe(30);
  });

  it('reads a large installation in pieces, with nothing missing or twice', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    for (let index = 0; index < 130; index += 1) {
      await givenChat(main, `c${index}`);
    }
    const pieces = await everythingIn(main);
    const chats = pieces.filter(({ table }) => table === 'conversation');
    expect(chats.map(({ rows }) => rows.length)).toStrictEqual([50, 50, 31]);
    const ids = chats.flatMap(({ rows }) => rows.map((row) => row['id']));
    expect(new Set(ids).size).toBe(131);
    const nothing = await everythingIn(other);
    expect(nothing.every(({ rows }) => rows.length === 0)).toBe(true);
  });

  it('holds nothing that lets somebody in', async () => {
    const { main } = current();
    const ana = await givenInstallation(main);
    await main.signIn.linkDevice(ownActOf(ana), linkOf('phone'));
    const text = JSON.stringify(await everythingIn(main));
    for (const secret of ['link-', 'token-', 'hash-', 'public_key', 'passkey_id']) {
      expect(text).not.toContain(secret);
    }
  });
}
