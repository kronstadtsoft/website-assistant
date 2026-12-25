import {
  type QueryClient,
  queryOptions,
  type UseQueryResult,
  useQuery,
} from '@tanstack/react-query';
import type { SiteState } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { staff } from '../server/server.ts';

export const SITES = ['sites'];
const sitesQuery = queryOptions({
  queryKey: SITES,
  queryFn: async () => parseResponse(staff.sites.$get()),
});

export function useSites(): UseQueryResult<SiteState[]> {
  return useQuery(sitesQuery);
}

/** As the server has them now. Every page that shows them is drawn again. */
export async function loadSites(client: QueryClient): Promise<SiteState[]> {
  return client.query({ ...sitesQuery, staleTime: 0 });
}

export async function createSite(site: Pick<SiteState, 'id' | 'settings'>): Promise<void> {
  await parseResponse(staff.sites.$post({ json: site }));
}

/** Turns an assistant on with the settings that this person has seen. */
export async function turnOn(site: SiteState): Promise<void> {
  await give(site, site.shown);
}
export async function turnOff(site: SiteState): Promise<void> {
  await give(site, null);
}
/** For good, with everything that belongs to it. */
export async function deleteSite({ id, decided }: SiteState): Promise<void> {
  const query = { expected: String(decided) };
  await parseResponse(staff.sites[':site'].$delete({ param: { site: id }, query }));
}
/** Visitors get this version, or none. */
async function give({ id, decided }: SiteState, version: number | null): Promise<void> {
  const json = { expected: decided, version };
  await parseResponse(staff.sites[':site'].version.$put({ param: { site: id }, json }));
}
