import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { type InferResponseType, parseResponse } from 'hono/client';
import { mayPass } from '../server/refusal.ts';
import { staff } from '../server/server.ts';

export const ALERTS = ['alerts'];
export type AlertState = InferResponseType<typeof staff.alerts.$get>;
/** The timer looks every few minutes, so asking more often shows nothing new. */
const SOON = 60_000;

/** Something on the page will change without anybody pressing a button. */
function isMoving({ late, newest }: AlertState): boolean {
  const states = newest.flatMap(({ deliveries }) => deliveries.map(({ state }) => state));
  return late.length > 0 || states.includes('waiting');
}

export function useAlerts(): UseQueryResult<AlertState> {
  return useQuery({
    queryKey: ALERTS,
    queryFn: async () => parseResponse(staff.alerts.$get()),
    // The timer sends them, so whoever opens the page sees what is there now.
    staleTime: 0,
    refetchInterval: ({ state: { data, error } }) =>
      data !== undefined && isMoving(data) && mayPass(error) && SOON,
  });
}

/** Whether this person gets them by e-mail. */
export async function wantAlerts(wanted: boolean): Promise<void> {
  await parseResponse(staff.alerts.mine.$put({ json: { wanted } }));
}

export async function sendTestAlert(): Promise<void> {
  await parseResponse(staff.alerts.test.$post());
}
