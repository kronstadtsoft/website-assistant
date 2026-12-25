import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { NoAnswerError } from './deadline.ts';
import { isOutdated, isRefusedAs, isSignedOut, mayPass } from './refusal.ts';
import { sessionQuery } from './session.ts';

const FRESH = 10_000;
const TRIES = 2;

/** Whoever has waited a whole deadline hears of it, and does not wait for another one. */
function isWorthATry(error: Error): boolean {
  return mayPass(error) && !(error instanceof NoAnswerError);
}

/** Nearly every change is written in the history, so the history that is loaded is old after each of them. */
export const HISTORY = ['history'];

export function createQueryClient(): QueryClient {
  const client = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, { queryKey }) => {
        if (queryKey[0] !== sessionQuery.queryKey[0]) {
          askWhoItIs(error);
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        askWhoItIs(error);
        if (isOutdated(error)) {
          void client.invalidateQueries();
        }
      },
      onSuccess: () => {
        void client.invalidateQueries({ queryKey: HISTORY });
      },
    }),
    defaultOptions: {
      queries: { staleTime: FRESH, retry: (tried, error) => tried < TRIES && isWorthATry(error) },
      // Without a connection a change fails at once. Otherwise it would wait, and happen when nobody expects it any more.
      mutations: { networkMode: 'always' },
    },
  });

  /** The session ended, or this person may do less than before. The first request that is refused notices it. */
  function askWhoItIs(error: Error): void {
    if (isSignedOut(error) || isRefusedAs('not allowed', error)) {
      void client.invalidateQueries({ queryKey: sessionQuery.queryKey });
    }
  }
  return client;
}
