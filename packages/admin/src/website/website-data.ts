import { keepPreviousData, type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { PageInfo, WebsiteSettings, WebsiteState, WholePage } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { mayPass } from '../server/refusal.ts';
import { staff } from '../server/server.ts';

/** The timer comes every two minutes, and what it reads is there a few seconds later. */
const SOON = 15_000;

/** Everything about the website of a site, and its pages. */
export function websiteOf(site: string): string[] {
  return ['website', site];
}

/** How its reading goes. While nothing is read, this wakes up when the next reading begins. */
export function useWebsite(site: string): UseQueryResult<WebsiteState> {
  return useQuery({
    queryKey: [...websiteOf(site), 'state'],
    queryFn: async () => parseResponse(staff.sites[':site'].website.$get({ param: { site } })),
    refetchInterval: ({ state: { data, error } }) =>
      data !== undefined &&
      data.settings !== null &&
      mayPass(error) &&
      Math.max(data.isAtWork ? 0 : data.nextAt - Date.now(), SOON),
  });
}

/** What is known about pages is old as soon as one was read, or as somebody changed which are used. */
type Version = Pick<WebsiteState, 'saved' | 'workedAt'>;

/** Every page that was found. */
export function usePages(site: string, { saved, workedAt }: Version): UseQueryResult<PageInfo[]> {
  return useQuery({
    queryKey: [...websiteOf(site), 'pages', saved, workedAt],
    queryFn: async () =>
      parseResponse(staff.sites[':site'].website.pages.$get({ param: { site } })),
    placeholderData: keepPreviousData,
  });
}

/** A page, and the `saved` of its website when it was loaded. */
interface SeenPage extends WholePage {
  saved: number | undefined;
}

/** It waits until its website is known. Until a newer one is here, the page stays as it was seen last. */
export function usePage(
  { site, id }: { site: string; id: string },
  website: Version | undefined,
): UseQueryResult<SeenPage> {
  const saved = website?.saved;
  return useQuery({
    queryKey: [...websiteOf(site), 'page', id, saved, website?.workedAt],
    queryFn: async (): Promise<SeenPage> => {
      const page = await parseResponse(staff.pages[':page'].$get({ param: { page: id } }));
      return { ...page, saved };
    },
    enabled: website !== undefined,
    placeholderData: keepPreviousData,
  });
}

interface SeenWebsite {
  site: string;
  /** `saved` of the website as this person has seen it. */
  expected: number;
}

export interface NewWebsite extends SeenWebsite {
  /** Null when it is not read any more. */
  settings: WebsiteSettings | null;
}

export async function saveWebsite({ site, ...json }: NewWebsite): Promise<void> {
  await parseResponse(staff.sites[':site'].website.$put({ param: { site }, json }));
}

export async function readNow({ site, ...json }: SeenWebsite): Promise<void> {
  await parseResponse(staff.sites[':site'].website.readings.$post({ param: { site }, json }));
}
