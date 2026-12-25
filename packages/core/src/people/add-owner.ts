import type { Ids } from '../shared/secrets.ts';
import { type Clock, DAY } from '../shared/time.ts';
import { parse } from '../shared/valid.ts';
import { newLink } from './links.ts';
import { NewMember, type PeopleStore } from './people-store.ts';

/**
 * The first owner, or a new one when no owner can sign in any more. Only whoever controls the installation can do this.
 * Returns the token of the link, which works for one day. Refused as 'taken' when somebody already has this address:
 * the new owner then needs another one, and can reset the old account in the panel.
 */
export async function addOwner(
  { people, clock, ids }: { people: PeopleStore; clock: Clock; ids: Ids },
  who: { name: string; email: string },
): Promise<string> {
  const { name, email } = parse(NewMember, { ...who, role: 'owner' });
  const now = clock.now();
  const { token, link } = await newLink(ids, now + DAY);
  await people.addOwner({ id: ids.id(), name, email, link }, now);
  return token;
}
