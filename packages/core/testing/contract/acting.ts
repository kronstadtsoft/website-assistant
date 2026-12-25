import { expect, it } from 'vitest';
import { DAY } from '../../src/shared/time.ts';
import { sampleDraft, sampleSettings } from '../samples.ts';
import { BLOCKED, CHANGES, FAY, givenEverything, givenOwners, pictureOf } from './changes.ts';
import {
  actOf,
  type Current,
  givenChat,
  givenOwner,
  givenSite,
  JOB,
  joins,
  linkOf,
  NOW,
  SITE,
  visitorOf,
} from './given.ts';

const settings = sampleSettings();

export function actingTests(current: Current): void {
  it.each(CHANGES)('%s is written down together with the change', async (action, change, given) => {
    const { main } = current();
    const act = actOf(await given(main), NOW + 1);
    const { entries: before } = await main.audit.list(null, 100);
    await change(main, act);
    const { entries } = await main.audit.list(null, 100);
    const entry = { id: act.id, at: NOW + 1, person: { id: 'ana', name: 'ana' }, action };
    expect(entries).toStrictEqual([expect.objectContaining(entry), ...before]);
  });

  it.each(CHANGES)('%s is refused without the access of now', async (_, change, given) => {
    const { main } = current();
    const ana = await given(main);
    const before = await pictureOf(main);
    for (const person of [
      { ...ana, access: ana.access - 1 },
      { ...ana, role: 'administrator' } as const,
      { ...ana, id: 'nobody' },
      FAY,
    ]) {
      await expect(change(main, actOf(person))).rejects.toThrow('not allowed');
    }
    expect(await pictureOf(main)).toStrictEqual(before);
  });

  it.each(BLOCKED)('%s is refused while a restore is at work', async (_, change) => {
    const { main } = current();
    const ana = await givenOwners(main);
    await main.backup.beginRestore(actOf(ana), JOB);
    const before = await pictureOf(main);
    await expect(change(main, actOf(ana))).rejects.toThrow('restoring');
    expect(await pictureOf(main)).toStrictEqual(before);
  });

  it.each(CHANGES)('%s changes nothing in another workspace', async (_, change, given) => {
    const { main, other } = current();
    await given(main);
    const before = await pictureOf(main);
    await change(other, actOf(await given(other)));
    expect(await pictureOf(main)).toStrictEqual(before);
  });

  it('what is deleted or forgotten in one workspace stays in another one', async () => {
    const { main, other } = current();
    for (const database of [main, other]) {
      await givenEverything(database);
      await givenChat(database, 'd');
      await database.signIn.keepChallenge({ id: 'x', person: null, until: NOW + DAY });
      await database.backup.begin(null, JOB);
    }
    const before = await pictureOf(main);
    const { chats, signIn, traces, audit, jobs } = other;
    await chats.removeOwn(visitorOf('d'));
    await signIn.leave('phone');
    expect(await chats.expire(NOW + DAY)).toBe(1);
    // The sessions of Ana, Eva and Dan, and the challenge.
    expect(await signIn.expire(NOW + DAY)).toBe(4);
    expect(await traces.expire(NOW + 1)).toBe(1);
    expect(await audit.expire(NOW + 1)).toBeGreaterThan(0);
    expect(await jobs.take('run', NOW, NOW + 1)).toStrictEqual({ name: 'backup', ...JOB });
    await jobs.save('run', 'later');
    await jobs.end('run');
    expect(await pictureOf(main)).toStrictEqual(before);
    expect(await main.signIn.session('token-phone', NOW)).not.toBeNull();
    expect(await main.signIn.takeChallenge('x', NOW)).not.toBeNull();
    expect(await main.jobs.take('run', NOW, NOW + 1)).not.toBeNull();
  });

  it('somebody who was changed, reset or removed can do nothing with what they had', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    const eva = await givenOwner(main, 'eva');
    const { people, sites } = main;
    async function anaSaves(access: number, expected: number): Promise<void> {
      return sites.save(actOf({ ...ana, access }), { id: SITE, expected, settings });
    }
    await people.changeRole(actOf(eva), { id: 'ana', expected: 1, role: 'owner' });
    await expect(anaSaves(1, 0)).rejects.toThrow('not allowed');
    await anaSaves(2, 0);
    await people.reset(actOf(eva), { id: 'ana', expected: 2, link: linkOf('again') });
    await expect(anaSaves(2, 1)).rejects.toThrow('not allowed');
    await expect(anaSaves(3, 1)).rejects.toThrow('not allowed');
    expect(await joins(main, ana, 'again')).toMatchObject({ access: 4 });
    await anaSaves(4, 1);
    await people.remove(actOf(eva), { id: 'ana', evenOwner: true });
    await expect(anaSaves(4, 2)).rejects.toThrow('not allowed');
  });

  it('the log keeps the names of what is gone', async () => {
    const { main } = current();
    const ana = await givenEverything(main);
    await main.people.remove(actOf(ana, NOW + 1), { id: 'dan', evenOwner: true });
    await main.texts.publish(actOf(ana, NOW + 2), { id: 'a', revision: null, expected: 1 });
    const { entries } = await main.audit.list(null, 2);
    expect(entries).toMatchObject([
      { action: 'text.withdrawn', target: { id: 'a', name: 'Program' }, detail: null },
      { action: 'person.removed', target: { id: 'dan', name: 'dan' } },
    ]);
  });

  it('of many changes at once that saw the same state, one counts', async () => {
    const { main } = current();
    const ana = await givenEverything(main);
    const draft = sampleDraft('nou');
    const saves = Array.from({ length: 20 }, async () =>
      main.texts.save(actOf(ana), { id: 'a', expected: 1, draft }),
    );
    const decisions = Array.from({ length: 20 }, async () =>
      main.texts.publish(actOf(ana), { id: 'a', revision: null, expected: 1 }),
    );
    const results = await Promise.all([Promise.allSettled(saves), Promise.allSettled(decisions)]);
    const done = results.map((all) => all.filter(({ status }) => status === 'fulfilled').length);
    expect(done).toStrictEqual([1, 1]);
    expect(await main.texts.list(SITE)).toMatchObject([{ latest: 2, decided: 2 }]);
  });

  it('the log is read in pages, the newest first, and forgets what is old', async () => {
    const { main, other } = current();
    const ana = await givenEverything(main);
    for (const [index, at] of [5, 5, 4, 6].entries()) {
      await main.sites.create(actOf(ana, at), { id: `s${index}`, settings });
    }
    const whole = await main.audit.list(null, 100);
    expect(whole.next).toBeNull();
    // With one entry on a page, a page also ends between the two of the same moment.
    for (const limit of [1, 3]) {
      const seen = [];
      let page = await main.audit.list(null, limit);
      while (page.next) {
        expect(page.entries).toHaveLength(limit);
        seen.push(...page.entries);
        page = await main.audit.list(page.next, limit);
      }
      expect([...seen, ...page.entries]).toStrictEqual(whole.entries);
    }
    expect(whole.entries.slice(-4).map(({ at }) => at)).toStrictEqual([6, 5, 5, 4]);
    expect(await main.audit.expire(6)).toBe(3);
    expect(await other.audit.list(null, 100)).toStrictEqual({ entries: [], next: null });
  });
}
