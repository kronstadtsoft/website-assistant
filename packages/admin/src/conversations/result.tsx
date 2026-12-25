import type { Outcome } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { State, type Tone } from '../parts/state.tsx';

/** Only what somebody should look at has a colour. */
const TONES: Record<Outcome, Tone> = {
  answered: 'none',
  fallback: 'wait',
  small_talk: 'none',
  off_topic: 'none',
  failed: 'bad',
};

/** What stands in place of an answer from the texts. */
const INSTEAD: Record<Outcome, string> = {
  answered: words.conversations.sawContacts,
  fallback: words.conversations.sawContacts,
  off_topic: words.conversations.sawContacts,
  small_talk: words.conversations.sawGreeting,
  failed: words.conversations.sawFailure,
};

export function Result({ outcome }: { outcome: Outcome | null }): ReactNode {
  return outcome === null ? (
    <State tone="none">{words.conversations.running}</State>
  ) : (
    <State tone={TONES[outcome]}>{words.conversations.outcomes[outcome]}</State>
  );
}

export function Answer({ text, outcome }: { text: string | null; outcome: Outcome }): ReactNode {
  return text === null ? (
    <p className="soft">{INSTEAD[outcome]}</p>
  ) : (
    <p className="long">{text}</p>
  );
}

/** What the visitor said about the answer, if anything. */
export function Opinion({ helpful }: { helpful: boolean | null }): ReactNode {
  return (
    helpful !== null && (
      <State tone={helpful ? 'none' : 'wait'}>
        {helpful ? words.conversations.helpful : words.conversations.unhelpful}
      </State>
    )
  );
}
