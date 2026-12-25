import type { WebsiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { State } from '../parts/state.tsx';

/** How the reading goes: when it was, when it will be, and what is wrong. */
export function Progress({ website }: { website: WebsiteState }): ReactNode {
  const { failingSince, isUsed } = website;
  return (
    <div className="progress">
      <output>
        {failingSince !== null && (
          <>
            <State tone="bad">{words.website.failing}</State>{' '}
            {words.website.failingSince(day(failingSince))} {isUsed && words.website.stillUsed}{' '}
          </>
        )}
        {timeOf(website)}
      </output>
    </div>
  );
}

function timeOf({ isAtWork, beganAt, readAt, nextAt, failingSince }: WebsiteState): string {
  if (beganAt !== null) {
    return words.website.reading(day(beganAt));
  }
  if (isAtWork) {
    return words.website.soon;
  }
  return readAt === null || failingSince !== null
    ? words.website.next(day(nextAt))
    : words.website.last(day(readAt), day(nextAt));
}
