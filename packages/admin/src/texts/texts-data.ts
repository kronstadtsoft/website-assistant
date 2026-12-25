import { type UseQueryResult, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Draft, TextState, Trial, TrialResult, WholeText } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { REPEATABLE } from '../server/deadline.ts';
import { staff } from '../server/server.ts';
import { isSame } from './draft-values.ts';

function nameOf(id: string): string[] {
  return ['text', id];
}

async function read(id: string): Promise<WholeText> {
  return parseResponse(staff.texts[':text'].$get({ param: { text: id } }));
}

export function useTexts(site: string): UseQueryResult<TextState[]> {
  return useQuery({
    queryKey: ['texts', site],
    queryFn: async () => parseResponse(staff.sites[':site'].texts.$get({ param: { site } })),
  });
}

/** The server does not know a new text until it is saved. */
export function useText(id: string, isNew: boolean): UseQueryResult<WholeText> {
  return useQuery({
    queryKey: nameOf(id),
    queryFn: async () => read(id),
    enabled: !isNew,
  });
}

/** What a visitor would get who asks this. */
export async function tryQuestion({ site, ...json }: Trial): Promise<TrialResult> {
  return parseResponse(staff.sites[':site'].trials.$post({ param: { site }, json }, REPEATABLE));
}

/** What this browser remembers of the texts. */
export interface Memory {
  /** After a change to texts of a site: they are asked for again. */
  reload: (site: string, ids: string[]) => Promise<void>;
  /** The page of this text begins with what is known here already. */
  keep: (one: WholeText) => void;
  /** Loads a text that this page has not asked for yet. */
  load: (id: string) => Promise<void>;
}

export function useMemory(): Memory {
  const client = useQueryClient();
  return {
    async reload(site, ids) {
      const old = [['texts', site], ...ids.map((id) => nameOf(id))];
      await Promise.all(old.map(async (queryKey) => client.invalidateQueries({ queryKey })));
    },
    keep(one) {
      client.setQueryData(nameOf(one.text.id), one);
    },
    async load(id) {
      await client.query({ queryKey: nameOf(id), queryFn: async () => read(id) });
    },
  };
}

/** Visitors get this version of a text, or none. `text` is as this person has seen it. */
export async function show(
  { id, decided }: Pick<TextState, 'id' | 'decided'>,
  revision: number | null,
): Promise<void> {
  const json = { expected: decided, revision };
  await parseResponse(staff.texts[':text'].published.$put({ param: { text: id }, json }));
}

/** Each text as it was before the restore, up to the first one that fails. */
export async function showAgain(waiting: TextState[]): Promise<{ done: number; failure: unknown }> {
  for (const [done, text] of waiting.entries()) {
    try {
      await show(text, text.before);
    } catch (error) {
      return { done, failure: error };
    }
  }
  return { done: waiting.length, failure: null };
}

export interface Work {
  site: string;
  id: string;
  /** The text as this person has seen it. Null for one that was never saved. */
  text: TextState | null;
  known: { number: number; draft: Draft };
  sent: Draft;
  /** Visitors get it too. */
  isPublic: boolean;
  /** The version of a colleague that this one goes over, knowingly. */
  over: number | null;
}

export interface Stored {
  number: number;
  /** A text that was saved for the first time, as the server has it before it is published. */
  first: WholeText | null;
  /** Why it could not be published. It is saved anyway. */
  failure: unknown;
}

/** Saves what is new in a text, and publishes it if asked. */
export async function store(work: Work): Promise<Stored> {
  const { id, text, isPublic } = work;
  const first = text === null ? await create(work) : null;
  const number = first ? first.text.latest : await save(work);
  if (!isPublic) {
    return { number, first, failure: null };
  }
  try {
    await show({ id, decided: text?.decided ?? 0 }, number);
    return { number, first, failure: null };
  } catch (error) {
    return { number, first, failure: error };
  }
}

async function create({ site, id, sent }: Work): Promise<WholeText> {
  const json = { id, draft: sent };
  return parseResponse(staff.sites[':site'].texts.$post({ param: { site }, json }));
}

async function save({ id, known, sent, over }: Work): Promise<number> {
  if (over === null && isSame(sent, known.draft)) {
    return known.number;
  }
  const expected = over ?? known.number;
  const json = { expected, draft: sent };
  await parseResponse(staff.texts[':text'].$put({ param: { text: id }, json }));
  // The server numbers the versions one after the other, and refuses this one if there is a newer one already.
  return expected + 1;
}
