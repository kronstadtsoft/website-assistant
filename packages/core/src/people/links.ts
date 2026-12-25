// A link lets one person in once: an invitation, a reset, or another device of their own.
import { hashOf, type Ids } from '../shared/secrets.ts';
import type { Link } from './people-store.ts';

/** The token goes into the link. Only its hash is stored. */
export async function newLink(ids: Ids, until: number): Promise<{ token: string; link: Link }> {
  const token = ids.secret();
  return { token, link: { hash: await hashOf(token), until } };
}
