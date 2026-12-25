import type { PageInfo } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { State } from '../parts/state.tsx';
import { TONES } from './page-filter.ts';

/** Whether visitors are answered from a page, and what came of the last try to read it when that is something else. */
export function PageState({
  page: { state, title },
}: {
  page: Pick<PageInfo, 'state' | 'title'>;
}): ReactNode {
  return (
    <span className="states">
      {title !== null && <State tone="live">{words.website.states.read}</State>}{' '}
      {state !== 'read' && <State tone={TONES[state]}>{words.website.states[state]}</State>}
    </span>
  );
}
