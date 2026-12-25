import { type QueryClient, type UseQueryResult, useQuery } from '@tanstack/react-query';
import type { BackupState } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { mayPass } from '../server/refusal.ts';
import { staff } from '../server/server.ts';

export const BACKUPS = ['backups'];
/** The timer of the server does the work every minute, so asking more often shows nothing new. */
const SOON = 10_000;

function isAtWork({ making, restoring }: BackupState): boolean {
  return making || restoring !== null;
}

/** While the server makes a backup or restores one, this keeps asking how far it is. */
export function useBackups(): UseQueryResult<BackupState> {
  return useQuery({
    queryKey: BACKUPS,
    queryFn: async () => parseResponse(staff.backups.$get()),
    refetchInterval: ({ state: { data, error } }) =>
      data !== undefined && isAtWork(data) && mayPass(error) && SOON,
  });
}

/** After a restore there are sites, texts and people that nobody has loaded yet. */
export async function loadRestored(client: QueryClient): Promise<void> {
  await client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== BACKUPS[0] });
}

export async function askForBackup(): Promise<void> {
  await parseResponse(staff.backups.$post());
}
export async function startRestore(name: string): Promise<void> {
  await parseResponse(staff.backups.restore.$post({ json: { name } }));
}
export async function giveUpRestore(restore: string): Promise<void> {
  await parseResponse(staff.backups.restore[':restore'].$delete({ param: { restore } }));
}
