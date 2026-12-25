import { describe, expect, it } from 'vitest';
import { addOwner } from '../../src/people/add-owner.ts';
import { NewMember } from '../../src/people/people-store.ts';
import { must } from '../../src/shared/must.ts';
import { hashOf } from '../../src/shared/secrets.ts';
import { DAY } from '../../src/shared/time.ts';
import { NotValidError, parse } from '../../src/shared/valid.ts';
import type { Staff } from '../../src/staff/staff.ts';
import { openShop, type Shop } from '../../testing/shop/shop.ts';

const DAN = { name: 'Dan', email: 'dan@example.test', role: 'viewer' } as const;

/** Whom the link lets in now. */
async function linked({ parts }: Shop, token: string): Promise<string | undefined> {
  const { database, clock } = parts;
  const person = await database.signIn.linked(await hashOf(token), clock.now());
  return person?.id;
}

async function idOf({ people }: Staff, email: string): Promise<string> {
  const members = await people.list();
  return must(members.find((member) => member.email === email)).id;
}

describe('an invitation', () => {
  it('works for three days, and is stored only as a hash', async () => {
    const shop = await openShop();
    const { id, token, until } = await shop.staff.people.invite(DAN);
    expect(until).toBe(shop.parts.clock.now() + 3 * DAY);
    expect(await linked(shop, token)).toBe(id);
    shop.parts.clock.at += 3 * DAY;
    expect(await linked(shop, token)).toBeUndefined();
  });

  it('is refused for an address that somebody has', async () => {
    const shop = await openShop();
    await shop.staff.people.invite(DAN);
    await expect(shop.staff.people.invite(DAN)).rejects.toThrow('taken');
  });

  it('writes the address in small letters', () => {
    expect(parse(NewMember, { ...DAN, email: 'DAN@example.test' })).toStrictEqual(DAN);
  });

  it.each([{ name: ' ' }, { email: 'dan' }, { role: 'root' }])(
    'needs a name, an address and a role that exists: %o',
    (wrong) => {
      expect(() => parse(NewMember, { ...DAN, ...wrong })).toThrow(NotValidError);
    },
  );

  it('can be made again, and then only the new one works', async () => {
    const shop = await openShop();
    const { id, token } = await shop.staff.people.invite(DAN);
    const again = await shop.staff.people.reset(id, 0);
    expect(again.until).toBe(shop.parts.clock.now() + 3 * DAY);
    expect(await linked(shop, token)).toBeUndefined();
    expect(await linked(shop, again.token)).toBe(id);
  });
});

describe('the people desk', () => {
  it('gives somebody who has already joined just as long to use a new link', async () => {
    const shop = await openShop();
    const { person } = await shop.staffAs('viewer');
    const { until } = await shop.staff.people.reset(person.id, person.access);
    const now = shop.parts.clock.now();
    expect(until).toBe(now + 3 * DAY);
    // Everybody in the shop lives at the same time.
    const { entries } = await shop.staff.audit(null);
    expect(new Set(entries.map(({ at }) => at))).toStrictEqual(new Set([now]));
  });

  it('does not let an administrator make, change or remove an owner', async () => {
    const shop = await openShop();
    const { person: owner } = await shop.staffAs('owner');
    const { person: viewer } = await shop.staffAs('viewer');
    const { people } = await shop.staffAs('administrator');
    const before = await people.list();
    const attempts = [
      async () => people.invite({ ...DAN, role: 'owner' }),
      async () => people.changeRole(viewer.id, viewer.access, 'owner'),
      async () => people.changeRole(owner.id, owner.access, 'viewer'),
      async () => people.reset(owner.id, owner.access),
      async () => people.remove(owner.id),
    ];
    for (const attempt of attempts) {
      await expect(attempt()).rejects.toThrow('not allowed');
    }
    expect(await people.list()).toStrictEqual(before);
  });

  it('does not let anybody change their own account, so one owner always stays', async () => {
    const shop = await openShop();
    const { people } = shop.staff;
    const { id, access } = shop.owner;
    await expect(people.changeRole(id, access, 'viewer')).rejects.toThrow('not allowed');
    await expect(people.remove(id)).rejects.toThrow('not allowed');
    await expect(people.reset(id, access)).rejects.toThrow('not allowed');
  });

  it('two owners who remove each other at once cannot both succeed', async () => {
    const shop = await openShop();
    const eva = await shop.staffAs('owner');
    const results = await Promise.allSettled([
      shop.staff.people.remove(eva.person.id),
      eva.people.remove(shop.owner.id),
    ]);
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
  });

  it('changes nobody who is not as they were seen any more', async () => {
    const shop = await openShop();
    const { people } = shop.staff;
    const { person } = await shop.staffAs('viewer');
    await people.changeRole(person.id, person.access, 'editor');
    for (const seen of [person.access, person.access + 2]) {
      await expect(people.reset(person.id, seen)).rejects.toThrow('changed');
      await expect(people.changeRole(person.id, seen, 'viewer')).rejects.toThrow('changed');
    }
  });

  it('removes somebody also when they have changed since', async () => {
    const shop = await openShop();
    const { people } = shop.staff;
    const { person } = await shop.staffAs('viewer');
    await people.changeRole(person.id, person.access, 'editor');
    await people.remove(person.id);
    expect(await people.list()).toMatchObject([{ id: shop.owner.id }]);
  });

  it('says when somebody is not there any more', async () => {
    const shop = await openShop();
    const { person } = await shop.staffAs('viewer');
    await shop.staff.people.remove(person.id);
    await expect(shop.staff.people.remove(person.id)).rejects.toThrow('not found');
  });
});

describe(addOwner, () => {
  it('gives a link that works for one day, and never takes over an account', async () => {
    const shop = await openShop();
    const { database, clock, ids } = shop.parts;
    const deps = { people: database.people, clock, ids };
    const token = await addOwner(deps, { name: 'Eva', email: 'eva@example.test' });
    const { id, role, linkUntil } = must(
      await database.people.read(await idOf(shop.staff, 'eva@example.test')),
    );
    expect({ role, linkUntil }).toStrictEqual({ role: 'owner', linkUntil: clock.now() + DAY });
    expect(await linked(shop, token)).toBe(id);
    const taken = addOwner(deps, { name: 'Ana', email: 'ana@example.test' });
    await expect(taken).rejects.toThrow('taken');
  });
});
