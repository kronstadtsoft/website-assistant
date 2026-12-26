import { CHATS } from './0001/chats.ts';
import { KNOWLEDGE } from './0001/knowledge.ts';
import { PEOPLE } from './0001/people.ts';
import { RUNNING } from './0001/running.ts';
import { SITES } from './0001/sites.ts';
import { LOOKS } from './0002/looks.ts';

/** Numbered steps. One that was released is never changed: a new one is added. */
export const STEPS: readonly (readonly string[])[] = [
  [...SITES, ...KNOWLEDGE, ...CHATS, ...PEOPLE, ...RUNNING],
  LOOKS,
];

/** The number of the newest step. */
export const NEWEST = STEPS.length;
