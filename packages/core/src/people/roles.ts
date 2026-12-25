import { z } from 'zod';
import { ROLES } from '../shared/values.ts';

export const Role = z.enum(ROLES);
export type Role = z.infer<typeof Role>;

/** Somebody who has signed in. */
export interface Person {
  id: string;
  name: string;
  role: Role;
  /** Goes up whenever what they may do changes, so that nothing they started before still counts. */
  access: number;
}

/** What somebody may do. The panel hides the rest, and the server refuses it. */
const ALL_RIGHTS = [
  'read',
  'knowledge',
  'conversations',
  'exports',
  'settings',
  'people',
  'owners',
  'audit',
  'backups',
  'deletion',
] as const;
export type Right = (typeof ALL_RIGHTS)[number];

const WHO: Record<Right, readonly Role[]> = {
  read: ROLES,
  knowledge: ['owner', 'administrator', 'editor'],
  conversations: ['owner', 'administrator', 'editor'],
  /** What visitors wrote leaves the panel. */
  exports: ['owner', 'administrator'],
  settings: ['owner', 'administrator'],
  people: ['owner', 'administrator'],
  owners: ['owner'],
  audit: ['owner', 'administrator'],
  backups: ['owner'],
  /** A whole site, with everything that belongs to it. */
  deletion: ['owner'],
};

export function may({ role }: Pick<Person, 'role'>, right: Right): boolean {
  return WHO[right].includes(role);
}

export function rightsOf(person: Person): Right[] {
  return ALL_RIGHTS.filter((right) => may(person, right));
}
