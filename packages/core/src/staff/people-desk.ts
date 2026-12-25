// Who works with the panel. Nobody can act on their own account here, so an owner can never lock the last owner out.
import type { Act } from '../audit/audit.ts';
import { newLink } from '../people/links.ts';
import type { Member, NewMember, PeopleStore } from '../people/people-store.ts';
import { may, type Right, type Role } from '../people/roles.ts';
import { found, RefusedError } from '../shared/errors.ts';
import type { Ids } from '../shared/secrets.ts';
import { DAY } from '../shared/time.ts';
import type { AtWork } from './staff.ts';

/** The token is shown once, inside a link. */
interface Invitation {
  id: string;
  token: string;
  until: number;
}

/** `expected` is `access` as this person has seen it. */
export interface PeopleDesk {
  list: () => Promise<Member[]>;
  invite: (member: NewMember) => Promise<Invitation>;
  /** For a lost phone or an invitation that ran out: only the new link lets them in. */
  reset: (id: string, expected: number) => Promise<Invitation>;
  changeRole: (id: string, expected: number, role: Role) => Promise<void>;
  /** However they have changed since: whoever wants somebody out must not have to try twice. */
  remove: (id: string) => Promise<void>;
}

const LINK_DAYS = 3;
/** Long enough for a weekend. Whoever is too late gets a new one. */
const LINK = LINK_DAYS * DAY;

export function createPeopleDesk(
  { people, ids }: { people: PeopleStore; ids: Ids },
  { person, need, act }: AtWork,
): PeopleDesk {
  function refuseSelf(id: string): void {
    if (id === person.id) {
      throw new RefusedError('not allowed');
    }
  }

  /** For changing somebody who is as this person has seen them. The change counts only if they still are. */
  async function actOn(id: string, expected: number): Promise<Act> {
    need('people');
    refuseSelf(id);
    const member = found(await people.read(id));
    if (member.access !== expected) {
      throw new RefusedError('changed');
    }
    return act(rightOver(member.role));
  }

  return {
    async list() {
      need('people');
      return people.list();
    },
    async invite(member) {
      const by = act(rightOver(member.role));
      const id = ids.id();
      const { token, link } = await newLink(ids, by.at + LINK);
      await people.invite(by, { ...member, id, link });
      return { id, token, until: link.until };
    },
    async reset(id, expected) {
      const by = await actOn(id, expected);
      const { token, link } = await newLink(ids, by.at + LINK);
      await people.reset(by, { id, expected, link });
      return { id, token, until: link.until };
    },
    async changeRole(id, expected, role) {
      need(rightOver(role));
      await people.changeRole(await actOn(id, expected), { id, expected, role });
    },
    async remove(id) {
      const by = act('people');
      refuseSelf(id);
      await people.remove(by, { id, evenOwner: may(person, 'owners') });
    },
  };
}

/** What somebody needs who gives this role, or changes a person who has it. */
function rightOver(role: Role): Right {
  return role === 'owner' ? 'owners' : 'people';
}
