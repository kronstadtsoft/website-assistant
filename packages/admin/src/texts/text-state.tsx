import type { TextState as Text } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { State } from '../parts/state.tsx';
import { useNow } from '../parts/use-now.ts';
import { shownOf } from './draft-values.ts';

/** What visitors get of the public version. Only "live" is green: a text that waits for its date is not used yet. */
export function PublicState({ text }: { text: Text }): ReactNode {
  const shown = shownOf(text, useNow());
  return <State tone={shown === 'live' ? 'live' : 'none'}>{words.texts[shown]}</State>;
}

export function TextState({ text }: { text: Text }): ReactNode {
  const isLive = shownOf(text, useNow()) === 'live';
  const isAhead = text.published !== null && text.published < text.latest;
  if (text.before !== null) {
    return <State tone="wait">{words.texts.review}</State>;
  }
  return (
    <span className="states">
      {!(isAhead && isLive) && <PublicState text={text} />}
      {isAhead && <State tone="wait">{words.texts.ahead}</State>}
    </span>
  );
}
