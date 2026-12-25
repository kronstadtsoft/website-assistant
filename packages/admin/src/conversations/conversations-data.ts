import {
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseQueryResult,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import type { ListedTurn, Page, StoredChat, Trace } from '@website-assistant/core';
import { STOPPED_BY_A_CHECK } from '@website-assistant/core/values';
import { parseResponse } from 'hono/client';
import { REPEATABLE } from '../server/deadline.ts';
import { PAGES, placeIn } from '../server/pages.ts';
import { isGone } from '../server/refusal.ts';
import { staff } from '../server/server.ts';
import { type Filter, startOfDay } from './filter.ts';

/** Which questions, as the server is asked for them. */
export type Wanted = Parameters<(typeof staff.sites)[':site']['exports']['$post']>[0]['query'];

export function wantedBy({ result, locale, text, from, until }: Filter): Wanted {
  return {
    ...(result !== undefined &&
      (result === 'stopped' ? { reason: [...STOPPED_BY_A_CHECK] } : { outcome: result })),
    ...(locale && { locale }),
    ...(text !== undefined && { text }),
    ...(from !== undefined && { from: String(startOfDay(from)) }),
    ...(until !== undefined && { until: String(startOfDay(until, 1)) }),
  };
}

export function useTurns(
  site: string,
  filter: Filter,
): UseInfiniteQueryResult<InfiniteData<Page<ListedTurn>>> {
  const wanted = wantedBy(filter);
  return useInfiniteQuery({
    ...PAGES,
    queryKey: ['turns', site, wanted],
    queryFn: async ({ pageParam }) => {
      const query = { ...wanted, ...placeIn(pageParam) };
      return parseResponse(staff.sites[':site'].turns.$get({ param: { site }, query }));
    },
    // While a search is on its way, the list before it stays. The list of another site never does.
    placeholderData: (before, query) => (query?.queryKey[1] === site ? before : undefined),
    // Somebody reads their way down this list. It must not move each time they come back to the window.
    refetchOnWindowFocus: false,
    // Visitors ask all the time, so whoever opens the list sees what is there now.
    refetchOnMount: 'always',
  });
}

/** For a file: many at once, and the history says who took them. */
export async function exportTurns({
  site,
  wanted,
}: {
  site: string;
  wanted: Wanted;
}): Promise<Page<ListedTurn>> {
  const param = { site };
  return parseResponse(staff.sites[':site'].exports.$post({ param, query: wanted }, REPEATABLE));
}

export function useConversation(id: string): UseQueryResult<StoredChat> {
  return useQuery({
    queryKey: ['conversation', id],
    queryFn: async () => parseResponse(staff.conversations[':id'].$get({ param: { id } })),
  });
}

/** It never changes, so it is loaded once. */
export function useTrace(id: string): UseQueryResult<Trace> {
  return useQuery({
    queryKey: ['trace', id],
    queryFn: async () => parseResponse(staff.traces[':id'].$get({ param: { id } })),
    staleTime: Infinity,
  });
}

/** Whoever wants it gone has what they want also when it was gone already. */
export async function removeConversation(id: string): Promise<void> {
  try {
    await parseResponse(staff.conversations[':id'].$delete({ param: { id } }));
  } catch (error) {
    if (!isGone(error)) {
      throw error;
    }
  }
}
