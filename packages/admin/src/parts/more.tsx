import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { explain } from '../server/refusal.ts';
import { Button } from './button.tsx';
import { Wrong } from './wrong.tsx';

/** Loads the next page of a long list. */
export function More({
  query: { error, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage },
}: {
  query: {
    error: Error | null;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
    /** Never fails itself: what goes wrong is in `error`. */
    fetchNextPage: () => unknown;
  };
}): ReactNode {
  return (
    hasNextPage && (
      <div className="more">
        <Wrong>{isFetchNextPageError ? explain(error, words.general.failed) : null}</Wrong>
        <Button
          isBusy={isFetchingNextPage}
          onPress={() => {
            fetchNextPage();
          }}
        >
          {words.general.more}
        </Button>
      </div>
    )
  );
}
