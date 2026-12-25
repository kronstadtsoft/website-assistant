import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { AiKey, KeyCheck, Provider } from '@website-assistant/core';
import { type InferResponseType, parseResponse } from 'hono/client';
import { staff } from '../server/server.ts';

export const AI = ['ai'];
/** The providers, their models, and the keys that are here. */
export type Ai = InferResponseType<typeof staff.ai.$get>;

export function useAi(): UseQueryResult<Ai> {
  return useQuery({ queryKey: AI, queryFn: async () => parseResponse(staff.ai.$get()) });
}

export interface NewKey {
  provider: Provider;
  key: AiKey;
  /** When the one before was added, as this person has seen it. Null when there was none. */
  expected: number | null;
}
/** Takes the place of the one before. Says what the provider thinks of it. */
export async function addKey({ provider, ...json }: NewKey): Promise<KeyCheck> {
  const { check } = await parseResponse(
    staff.ai.keys[':provider'].$put({ param: { provider }, json }),
  );
  return check;
}

export async function removeKey({
  provider,
  addedAt,
}: Pick<Ai['keys'][number], 'provider' | 'addedAt'>): Promise<void> {
  const query = { expected: String(addedAt) };
  await parseResponse(staff.ai.keys[':provider'].$delete({ param: { provider }, query }));
}

/** What keeps a model from working: its provider has no key here, or one that the server can no longer read. */
export interface KeyProblem {
  kind: 'no key' | 'closed key';
  provider: Provider;
}
/** Which models there are, and which keys can open them. */
export interface Choice extends Pick<Ai, 'models'> {
  keys: Pick<Ai['keys'][number], 'provider' | 'canBeOpened'>[];
}

export function keyProblems({ models, keys }: Choice, chosen: string[]): KeyProblem[] {
  const needed = new Set(
    models.filter(({ id }) => chosen.includes(id)).map(({ provider }) => provider),
  );
  return [...needed].flatMap((provider): KeyProblem[] => {
    const key = keys.find((one) => one.provider === provider);
    if (provider === null || key?.canBeOpened === true) {
      return [];
    }
    return [{ kind: key ? 'closed key' : 'no key', provider }];
  });
}
