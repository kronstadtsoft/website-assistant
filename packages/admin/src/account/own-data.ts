import { type UseQueryResult, useQuery, useQueryClient } from '@tanstack/react-query';
import { type InferResponseType, parseResponse } from 'hono/client';
import { words } from '../messages/messages.ts';
import { useTalk } from '../parts/talk.ts';
import { isRefusedAs, mayPass } from '../server/refusal.ts';
import { own } from '../server/server.ts';
import { sessionQuery } from '../server/session.ts';
import { useSend } from '../server/use-send.ts';

export const OWN_PASSKEYS = ['own', 'passkeys'];
const SOON = 3000;

export type OwnPasskey = InferResponseType<typeof own.passkeys.$get>[number];

/** `isWaiting` while another device can still get one, so that it shows up here by itself. */
export function useOwnPasskeys({
  isWaiting,
}: {
  isWaiting: boolean;
}): UseQueryResult<OwnPasskey[]> {
  return useQuery({
    queryKey: OWN_PASSKEYS,
    queryFn: async () => parseResponse(own.passkeys.$get()),
    refetchInterval: ({ state: { error } }) => isWaiting && mayPass(error) && SOON,
  });
}

/** Ends the session of this browser. */
export async function signOut(): Promise<void> {
  await parseResponse(own['sign-out'].$post());
}
export async function removePasskey(passkey: string): Promise<void> {
  await parseResponse(own.passkeys[':passkey'].$delete({ param: { passkey } }));
}
/** What goes into the link for another device of the same person. */
export type NewLink = InferResponseType<typeof own.device.$post>;
export async function linkDevice(): Promise<NewLink> {
  return parseResponse(own.device.$post());
}

/** A change to how somebody signs in. The server takes it only soon after a sign-in, so it may ask for a new one first. */
export function useOwnChange<T>({
  change,
  onDone,
}: {
  change: () => Promise<T>;
  onDone: (result: T) => Promise<void> | void;
}): { isPending: boolean; mutate: () => void } {
  const client = useQueryClient();
  const { failed, ask } = useTalk();
  // The sign-in then comes up over this page, and leads back to it.
  const startAgain = useSend({
    mutationFn: signOut,
    onSuccess: async () => client.invalidateQueries({ queryKey: sessionQuery.queryKey }),
    onError: (error) => failed(error, words.general.notDone),
  });
  return useSend({
    mutationFn: change,
    onSuccess: onDone,
    onError: async (error) => {
      if (!isRefusedAs('sign in again', error)) {
        failed(error, words.general.notDone);
        return;
      }
      if (await ask({ text: words.account.again, yes: words.account.againYes })) {
        startAgain.mutate();
      }
    },
  });
}
