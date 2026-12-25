import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { explain, isClosed } from '../server/refusal.ts';
import { Button } from './button.tsx';

/** What was asked of the server and is not here, or is old. */
export interface Asking {
  error: Error | null;
  isFetching: boolean;
  /** This computer is offline, so the server was not even asked. */
  isPaused: boolean;
  /** Never fails itself: what goes wrong is in `error`. */
  refetch: () => unknown;
}

/**
 * What a page shows, once it is here. What was loaded before stays when it cannot be loaded again, and the page says so.
 * It goes when this person may not see it any more, or when it is no longer there.
 */
export function Loaded<T>({
  query,
  children,
}: {
  query: Asking & {
    data: T | undefined;
    /** Only the next page of a long list did not come. That is said at the end of the list. */
    isFetchNextPageError?: boolean;
  };
  children: (data: T) => ReactNode;
}): ReactNode {
  const { data, error, isFetchNextPageError = false } = query;
  if (data === undefined || isClosed(error)) {
    return <Waiting query={query} />;
  }
  return (
    <>
      {!isFetchNextPageError && <Stale query={query} />}
      {children(data)}
    </>
  );
}

/** In place of something that is not here: it is on its way, or it could not be loaded. */
export function Waiting({ query }: { query: Asking }): ReactNode {
  const { error, isPaused } = query;
  if (error === null) {
    return (
      <output className="soft">{isPaused ? words.general.offline : words.general.loading}</output>
    );
  }
  return (
    <div className="notice" role="alert">
      <p>{explain(error, words.general.failed)}</p>
      {!isClosed(error) && <Retry query={query} />}
    </div>
  );
}

/** Above something that is here, but could not be loaded again. */
export function Stale({ query }: { query: Asking }): ReactNode {
  return (
    query.error !== null && (
      <div className="notice stale" role="alert">
        <p>{`${explain(query.error, words.general.failed)} ${words.general.maybeOld}`}</p>
        <Retry query={query} />
      </div>
    )
  );
}

/** Asks the server again. */
function Retry({ query: { isFetching, refetch } }: { query: Asking }): ReactNode {
  return (
    <div>
      <Button
        isBusy={isFetching}
        onPress={() => {
          refetch();
        }}
      >
        {words.general.retry}
      </Button>
    </div>
  );
}
