import { expect, it } from 'vitest';

import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import {
  actOf,
  type Current,
  givenOwner,
  givenPerson,
  joins,
  linkOf,
  NOW,
  ownActOf,
  passkeyOf,
  sessionOf,
} from './given.ts';

const DAN = { id: 'dan', name: 'Dan', email: 'dan@example.test', role: 'viewer' } as const;

export function peopleTests(current: Current): void {
  it('an invited person is not in until they use the link, which works once', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const link = linkOf('dan');
    await main.people.invite(actOf(ana), { ...DAN, link });
    const invited = {
      ...DAN,
      access: 0,
      admitted: false,
      wantsAlerts: true,
      linkUntil: link.until,
    };
    expect(await main.people.read('dan')).toStrictEqual(invited);
    const { role: _, ...who } = DAN;
    expect(await main.signIn.linked(link.hash, NOW)).toStrictEqual(who);
    expect(await joins(main, DAN, 'dan')).toStrictEqual({
      id: 'dan',
      name: 'Dan',
      role: 'viewer',
      access: 1,
    });
    const inside = { ...invited, access: 1, admitted: true, linkUntil: null };
    expect(await main.people.read('dan')).toStrictEqual(inside);
    expect(await main.signIn.linked(link.hash, NOW)).toBeNull();
    const again = main.signIn.join(
      { person: DAN, linkHash: link.hash },
      passkeyOf('other'),
      sessionOf('other'),
    );
    await expect(again).rejects.toThrow('not found');
  });

  it('a link ends at its time, and lets in nobody but its person', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    await main.people.invite(actOf(ana), { ...DAN, link: linkOf('dan') });
    expect(await main.signIn.linked('link-dan', NOW + DAY)).toBeNull();
    const late = sessionOf('late', { startedAt: NOW + DAY });
    const who = { person: DAN, linkHash: 'link-dan' };
    await expect(main.signIn.join(who, passkeyOf('p'), late)).rejects.toThrow('not found');
    const wrong = { person: ana, linkHash: 'link-dan' };
    const join = main.signIn.join(wrong, passkeyOf('p'), sessionOf('s'));
    await expect(join).rejects.toThrow('not found');
    expect(await main.people.read('dan')).toMatchObject({ admitted: false });
  });

  it('an address belongs to one person of a workspace', async () => {
    const { main, other } = current();
    const ana = await givenOwner(main);
    const same = { ...DAN, email: 'ana@example.test', link: linkOf('x') };
    await expect(main.people.invite(actOf(ana), same)).rejects.toThrow('taken');
    await expect(main.people.addOwner(same, NOW)).rejects.toThrow('taken');
    await givenOwner(other);
    expect(await other.people.list()).toHaveLength(1);
  });

  it('after a reset nothing works except the new link', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    await givenPerson(main, ana, DAN);
    await main.people.reset(actOf(ana), { id: 'dan', expected: 1, link: linkOf('new') });
    expect(await main.signIn.session('token-dan', NOW)).toBeNull();
    expect(await main.signIn.passkey('dan')).toBeNull();
    expect(await main.people.read('dan')).toMatchObject({ admitted: false, access: 2 });
    expect(await joins(main, DAN, 'new')).toMatchObject({ id: 'dan', access: 3 });
  });

  it('a new role counts at once, and ends an open link', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const dan = await givenPerson(main, ana, DAN);
    await main.signIn.linkDevice(ownActOf(dan), linkOf('phone'));
    await main.people.changeRole(actOf(ana), { id: 'dan', expected: 1, role: 'editor' });
    const session = await main.signIn.session('token-dan', NOW);
    expect(session?.person).toMatchObject({ role: 'editor', access: 2 });
    expect(await main.signIn.linked('link-phone', NOW)).toBeNull();
  });

  it('a change counts only for whoever saw the person as they are now', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    await givenPerson(main, ana, DAN);
    const { people } = main;
    const late = { id: 'dan', expected: 0 };
    const link = linkOf('new');
    await expect(people.reset(actOf(ana), { ...late, link })).rejects.toThrow('changed');
    const promotion = people.changeRole(actOf(ana), { ...late, role: 'owner' });
    await expect(promotion).rejects.toThrow('changed');
    const nobody = people.reset(actOf(ana), { id: 'nobody', expected: 1, link });
    await expect(nobody).rejects.toThrow('not found');
  });

  it('somebody who is removed is out at once', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    await givenPerson(main, ana, DAN);
    await main.people.remove(actOf(ana), { id: 'dan', evenOwner: false });
    expect(await main.signIn.session('token-dan', NOW)).toBeNull();
    expect(await main.people.list()).toMatchObject([{ id: 'ana' }]);
    const again = main.people.remove(actOf(ana), { id: 'dan', evenOwner: true });
    await expect(again).rejects.toThrow('not found');
  });

  it('somebody who has become an owner meanwhile is removed only by another owner', async () => {
    const { main } = current();
    const { people } = main;
    const ana = await givenOwner(main);
    const adi = await givenPerson(main, ana, { id: 'adi', role: 'administrator' });
    await givenPerson(main, ana, DAN);
    await people.changeRole(actOf(ana), { id: 'dan', expected: 1, role: 'owner' });
    const refused = people.remove(actOf(adi), { id: 'dan', evenOwner: false });
    await expect(refused).rejects.toThrow('not allowed');
    await people.remove(actOf(ana), { id: 'dan', evenOwner: true });
    expect(await people.list()).toHaveLength(2);
  });
}

export function signInTests(current: Current): void {
  it('a session ends at its time, or when somebody leaves', async () => {
    const { main, other } = current();
    const person = await givenOwner(main);
    const session = { id: 'ana', person, passkey: 'ana', startedAt: NOW };
    expect(await main.signIn.session('token-ana', NOW)).toStrictEqual(session);
    expect(await main.signIn.session('token-ana', NOW + DAY)).toBeNull();
    expect(await other.signIn.session('token-ana', NOW)).toBeNull();
    await main.signIn.leave('ana');
    expect(await main.signIn.session('token-ana', NOW)).toBeNull();
  });

  it('a passkey opens a session, and a count that does not grow shows a copy', async () => {
    const { main } = current();
    const person = await givenOwner(main);
    const { signIn } = main;
    async function enters(signCount: number, id: string): Promise<void> {
      return signIn.enter({ id: 'ana', signCount, person }, sessionOf(id));
    }
    await enters(0, 'a');
    await enters(0, 'b');
    await enters(5, 'c');
    expect(await signIn.session('token-c', NOW)).toMatchObject({ person });
    for (const signCount of [5, 0]) {
      await expect(enters(signCount, 'd')).rejects.toThrow('not allowed');
      expect(await signIn.session('token-d', NOW)).toBeNull();
    }
    await enters(4_294_967_295, 'e');
    expect(await signIn.passkey('ana')).toMatchObject({ signCount: 4_294_967_295, person });
  });

  it('a passkey does not open a session after the access has changed', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const dan = await givenPerson(main, ana, { id: 'dan', role: 'viewer' });
    await main.people.changeRole(actOf(ana), { id: 'dan', expected: 1, role: 'editor' });
    const entered = main.signIn.enter({ id: 'dan', signCount: 0, person: dan }, sessionOf('x'));
    await expect(entered).rejects.toThrow('not allowed');
  });

  it('a second passkey can be added and removed, but never the last one', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const dan = await givenPerson(main, ana, { id: 'dan', role: 'viewer' });
    const { signIn } = main;
    await signIn.linkDevice(ownActOf(ana), linkOf('phone'));
    expect(await joins(main, ana, 'phone')).toStrictEqual(ana);
    expect(await signIn.passkeysOf('ana')).toStrictEqual([passkeyOf('ana'), passkeyOf('phone')]);
    await expect(signIn.removePasskey(ownActOf(dan), 'ana')).rejects.toThrow('not found');
    await signIn.linkDevice(ownActOf(ana), linkOf('thief'));
    await signIn.removePasskey(ownActOf(ana), 'ana');
    expect(await signIn.linked('link-thief', NOW)).toBeNull();
    expect(await signIn.session('token-ana', NOW)).toBeNull();
    expect(await signIn.session('token-phone', NOW)).not.toBeNull();
    const last = signIn.removePasskey(ownActOf(ana, 'phone'), 'phone');
    await expect(last).rejects.toThrow('changed');
  });

  it('what somebody asks for in a session that has ended does not happen', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const { signIn } = main;
    await signIn.linkDevice(ownActOf(ana), linkOf('phone'));
    await joins(main, ana, 'phone');
    await signIn.leave('phone');
    const before = await main.audit.list(null, 100);
    const late = ownActOf(ana, 'phone');
    await expect(signIn.linkDevice(late, linkOf('x'))).rejects.toThrow('not allowed');
    await expect(signIn.removePasskey(late, 'ana')).rejects.toThrow('not allowed');
    expect(await signIn.passkeysOf('ana')).toHaveLength(2);
    expect(await signIn.linked('link-x', NOW)).toBeNull();
    expect(await main.audit.list(null, 100)).toStrictEqual(before);
  });

  it('of two passkeys that are removed at once, one stays', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    await main.signIn.linkDevice(ownActOf(ana), linkOf('phone'));
    await joins(main, ana, 'phone');
    const results = await Promise.allSettled(
      ['ana', 'phone'].map(async (id) => main.signIn.removePasskey(ownActOf(ana), id)),
    );
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(await main.signIn.passkeysOf('ana')).toHaveLength(1);
  });

  it('a passkey that is there already is not added again', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    await main.signIn.linkDevice(ownActOf(ana), linkOf('phone'));
    const before = await main.audit.list(null, 100);
    const who = { person: ana, linkHash: 'link-phone' };
    const again = main.signIn.join(who, passkeyOf('ana'), sessionOf('x'));
    await expect(again).rejects.toThrow('taken');
    expect(await main.signIn.session('token-x', NOW)).toBeNull();
    expect(await main.audit.list(null, 100)).toStrictEqual(before);
    // The link still works, with a passkey that is new.
    expect(await joins(main, ana, 'phone')).toStrictEqual(ana);
  });

  it('a challenge can be taken once, until its time', async () => {
    const { main, other } = current();
    const { signIn } = main;
    await signIn.keepChallenge({ id: 'a', person: 'ana', until: NOW + 5 });
    await signIn.keepChallenge({ id: 'b', person: null, until: NOW + 5 });
    expect(await other.signIn.takeChallenge('a', NOW)).toBeNull();
    const taken = await Promise.all(
      Array.from({ length: 5 }, async () => signIn.takeChallenge('a', NOW)),
    );
    expect(taken.filter((one) => one !== null)).toStrictEqual([{ person: 'ana' }]);
    expect(await signIn.takeChallenge('b', NOW + 5)).toBeNull();
    expect(await signIn.takeChallenge('b', NOW)).toStrictEqual({ person: null });
  });

  it('a company sign-in knows people by their address, once they have used their link', async () => {
    const { main, other } = current();
    const ana = await givenOwner(main);
    await main.people.invite(actOf(ana), { ...DAN, link: linkOf('dan') });
    expect(await main.signIn.byEmail(DAN.email)).toBeNull();
    const who = { person: DAN, linkHash: 'link-dan' };
    await main.signIn.admit(who, { id: 'entry', at: NOW });
    const dan = must(await main.signIn.byEmail(DAN.email));
    expect(dan).toStrictEqual({ id: 'dan', name: 'Dan', role: 'viewer', access: 1 });
    expect(await other.signIn.byEmail(DAN.email)).toBeNull();
    const { entries } = await main.audit.list(null, 100);
    const entry = { at: NOW, action: 'self.joined', person: { id: 'dan', name: 'Dan' } };
    expect(entries.find(({ id }) => id === 'entry')).toMatchObject(entry);
    const again = main.signIn.admit(who, { id: 'entry-2', at: NOW });
    await expect(again).rejects.toThrow('not found');
    await main.people.reset(actOf(ana), { id: 'dan', expected: 1, link: linkOf('new') });
    expect(await main.signIn.byEmail(DAN.email)).toBeNull();
  });

  it('forgets sessions and challenges that are over', async () => {
    const { main } = current();
    await givenOwner(main);
    await main.signIn.keepChallenge({ id: 'a', person: null, until: NOW });
    await main.signIn.keepChallenge({ id: 'b', person: null, until: NOW + 1 });
    expect(await main.signIn.expire(NOW)).toBe(1);
    expect(await main.signIn.expire(NOW + DAY)).toBe(2);
  });
}
