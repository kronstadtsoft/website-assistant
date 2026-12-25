import type { Member } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { State } from '../parts/state.tsx';
import { useNow } from '../parts/use-now.ts';

/** Can they come in? Somebody whose invitation has run out needs a new link. */
export function AccessState({ member: { admitted, linkUntil } }: { member: Member }): ReactNode {
  const now = useNow();
  if (admitted) {
    return <State tone="live">{words.people.active}</State>;
  }
  return linkUntil !== null && now < linkUntil ? (
    <State tone="wait">{words.people.invited(day(linkUntil))}</State>
  ) : (
    <State tone="bad">{words.people.expired}</State>
  );
}
