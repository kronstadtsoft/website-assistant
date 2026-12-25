import type { Act } from '../audit/audit.ts';
import type { Person } from '../people/roles.ts';
import type { Seen } from '../shared/seen.ts';
import type { Source } from '../shared/values.ts';
import type { Site } from '../site/site-store.ts';
import type { Draft } from './draft.ts';

/** A saved draft. It never changes. */
export interface Revision extends Draft {
  number: number;
  /** The name of whoever saved it, as it was then. */
  author: string;
  createdAt: number;
}

/** A text as staff see it in the list. */
export interface TextState {
  id: string;
  site: string;
  /** The title of the newest revision. */
  title: string;
  /** The revision that visitors get, or null. */
  published: number | null;
  /** The dates of the published revision. */
  startsAt: number | null;
  endsAt: number | null;
  /** The newest revision. */
  latest: number;
  updatedAt: number;
  /** Which revision was public when the backup was taken, until somebody decides after the restore. */
  before: number | null;
  /** Goes up with every decision about what visitors get. */
  decided: number;
}

/** What an answer was made from. A page of the website gets another revision when its text becomes another one. */
export interface RevisionRef {
  textId: string;
  revision: number;
}

/** To look one up in a `Map` or a `Set`. */
export function keyOf({ textId, revision }: RevisionRef): string {
  return `${textId} ${revision}`;
}

/** Which text something comes from, for whoever does not need all that it says. */
export interface TextName extends RevisionRef {
  kind: Source;
  title: string;
  url: string | null;
}

/** What visitors get right now. */
export interface PublishedText extends TextName {
  body: string;
  /** Visitors get it word for word. */
  isExact: boolean;
}

/** Always the same order, so that a provider can keep what it has read for the next question. What staff wrote comes first. */
export function inOrder(texts: PublishedText[]): PublishedText[] {
  return texts.toSorted((one, other) => {
    const [first, second] = [placeOf(one), placeOf(other)];
    return Number(first > second) - Number(first < second);
  });
}

function placeOf({ kind, textId }: PublishedText): string {
  return `${kind === 'text' ? 1 : 2} ${textId}`;
}

interface ForTrial {
  /** With the settings that visitors get, or would get. */
  site: Site;
  texts: PublishedText[];
}

export interface TextStore {
  list: (site: string) => Promise<TextState[]>;
  /** With its newest revisions, at most `limit`, and in any case the one that is public or was before a restore. */
  read: (id: string, limit: number) => Promise<{ text: TextState; revisions: Revision[] } | null>;
  /** What a colleague needs to try a question, also while the assistant is off. Refused as for every change by staff. */
  forTrial: (by: Person, site: string, now: number) => Promise<ForTrial>;
  create: (act: Act, text: { id: string; site: string; draft: Draft }) => Promise<void>;
  /** `expected` is the newest revision that the person has seen. The new one is the next number. */
  save: (act: Act, change: Seen & { draft: Draft }) => Promise<void>;
  /** Publishes a revision, or takes the text off with null. `expected` is `decided` as the person has seen it. */
  publish: (act: Act, choice: Seen & { revision: number | null }) => Promise<void>;
}
