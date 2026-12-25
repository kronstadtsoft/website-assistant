import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { MonthOfUse } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { staff } from '../server/server.ts';

const REFRESH = 300_000;

/** What the visitors of a site asked in a month, and what it cost. Without a month, it is this one. */
export function useUsage(site: string, month?: string): UseQueryResult<MonthOfUse> {
  return useQuery({
    queryKey: ['usage', site, month],
    queryFn: async () => {
      const query = month === undefined ? {} : { month };
      return parseResponse(staff.sites[':site'].usage.$get({ param: { site }, query }));
    },
    // Visitors ask all the time, and a limit ends with its day. Whoever comes back to the page sees what is true now.
    staleTime: 0,
    refetchInterval: month === undefined && REFRESH,
  });
}
