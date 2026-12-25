import { z } from 'zod';
import type { Act } from '../audit/audit.ts';
import type { Seen } from '../shared/seen.ts';
import { written } from '../shared/valid.ts';
import { MAX_MEMBER } from '../shared/values.ts';
import { Role } from './roles.ts';

/** Whoever is invited. Only alerts are sent to the address. It tells people apart, and Cloudflare Access knows them by it. */
export const NewMember = z.strictObject({
  name: written(MAX_MEMBER.name),
  email: z.email().max(MAX_MEMBER.email).toLowerCase(),
  role: Role,
});
export type NewMember = z.infer<typeof NewMember>;

/** A person who works with the panel, or who was invited to. */
export interface Member extends NewMember {
  id: string;
  /** See `Person`. A change must name the number that its author saw. */
  access: number;
  /** True once they have used their invitation, until a reset or a restore. */
  admitted: boolean;
  /** By e-mail, as long as their role can do something about them. */
  wantsAlerts: boolean;
  /** Until when their link works, if they have one. */
  linkUntil: number | null;
}

/** Lets one person in once. The token itself is only in the link. */
export interface Link {
  hash: string;
  until: number;
}

/** In a change, `expected` is `access`. */
export interface PeopleStore {
  list: () => Promise<Member[]>;
  read: (id: string) => Promise<Member | null>;
  /** Refused as 'taken' when somebody already has this address. */
  invite: (act: Act, member: NewMember & { id: string; link: Link }) => Promise<void>;
  /** Everything they sign in with is gone, and only the new link lets them in. */
  reset: (act: Act, change: Seen & { link: Link }) => Promise<void>;
  /** It counts from their next request on, and an open link of theirs stops working. */
  changeRole: (act: Act, change: Seen & { role: Role }) => Promise<void>;
  /** For whoever acts. Everybody decides this for themself only. */
  wantAlerts: (act: Act, wanted: boolean) => Promise<void>;
  /** However they have changed since: whoever wants somebody out must not have to try twice. */
  remove: (act: Act, person: { id: string; evenOwner: boolean }) => Promise<void>;
  /** By whoever controls the installation. Refused as 'taken' when somebody already has this address. */
  addOwner: (
    owner: { id: string; name: string; email: string; link: Link },
    at: number,
  ) => Promise<void>;
}
