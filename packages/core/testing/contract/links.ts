import { expect, it } from 'vitest';
import type { Database } from '../../src/database.ts';
import { DAY } from '../../src/shared/time.ts';
import {
  actOf,
  type Current,
  givenOwner,
  givenPerson,
  linkOf,
  NOW,
  ownActOf,
  passkeyOf,
  sessionOf,
} from './given.ts';

const DAN = { id: 'dan', name: 'Dan', email: 'dan@example.test', role: 'viewer' } as const;
const WHO = { person: DAN, linkHash: 'link-dan' };

/** The people whom these links let in. */
async function letIn({ signIn }: Database, names: string[]): Promise<(string | undefined)[]> {
  const people = await Promise.all(names.map(async (name) => signIn.linked(`link-${name}`, NOW)));
  return people.map((person) => person?.id);
}

export function linkTests(current: Current): void {
  it('of many who use one link at once, one gets in', async () => {
    const { main } = current();
    const { people, signIn } = main;
    await people.invite(actOf(await givenOwner(main)), { ...DAN, link: linkOf('dan') });
    const uses = Array.from({ length: 10 }, async (_, index) =>
      signIn.join(WHO, passkeyOf(`p${index}`), sessionOf(`s${index}`)),
    );
    const elsewhere = Array.from({ length: 10 }, async (_, index) =>
      signIn.admit(WHO, { id: `entry-${index}`, at: NOW }),
    );
    const results = await Promise.allSettled([...uses, ...elsewhere]);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(await people.read('dan')).toMatchObject({ admitted: true, access: 1, linkUntil: null });
    const { entries } = await main.audit.list(null, 100);
    const joined = entries.filter(({ action }) => action === 'self.joined');
    expect(joined.map(({ person }) => person.id).toSorted()).toStrictEqual(['ana', 'dan']);
  });

  it('a new link ends the one before', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const dan = await givenPerson(main, ana, DAN);
    await main.signIn.linkDevice(ownActOf(dan), linkOf('phone'));
    expect(await letIn(main, ['phone'])).toStrictEqual(['dan']);
    await main.signIn.linkDevice(ownActOf(dan), linkOf('tablet'));
    expect(await letIn(main, ['phone', 'tablet'])).toStrictEqual([undefined, 'dan']);
    await main.people.reset(actOf(ana), { id: 'dan', expected: 1, link: linkOf('new') });
    expect(await letIn(main, ['tablet', 'new'])).toStrictEqual([undefined, 'dan']);
  });

  it('a company sign-in uses a link only in its time, for its person and in its workspace', async () => {
    const { main, other } = current();
    const ana = await givenOwner(main);
    await main.people.invite(actOf(ana), { ...DAN, link: linkOf('dan') });
    const before = await main.audit.list(null, 100);
    const refused = [
      async () => main.signIn.admit(WHO, { id: 'entry', at: NOW + DAY }),
      async () => main.signIn.admit({ ...WHO, person: ana }, { id: 'entry', at: NOW }),
      async () => other.signIn.admit(WHO, { id: 'entry', at: NOW }),
    ];
    for (const admit of refused) {
      await expect(admit()).rejects.toThrow('not found');
    }
    expect(await main.people.read('dan')).toMatchObject({ admitted: false, access: 0 });
    expect(await main.audit.list(null, 100)).toStrictEqual(before);
    expect(await letIn(main, ['dan'])).toStrictEqual(['dan']);
  });
}
