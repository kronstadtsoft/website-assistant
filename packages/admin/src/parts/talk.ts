import { createContext, useContext } from 'react';
import type { Sentences } from '../server/refusal.ts';

/** `good` goes away by itself. The others wait until somebody closes them: `bad` when something went wrong, `note` when not. */
type SaidTone = 'good' | 'note' | 'bad';

export interface Question {
  text: string;
  yes: string;
  /** Something is gone after a yes. */
  danger?: boolean;
}

export interface Talk {
  /** A short message after an action. */
  say: (text: string, tone?: SaidTone) => void;
  /** Says why something could not be done. `own` has the sentences of this one action. */
  failed: (error: unknown, otherwise: string, own?: Sentences) => void;
  /** One question at a time: a new one is a no to the one before it. */
  ask: (question: Question) => Promise<boolean>;
}

export const TalkContext = createContext<Talk | null>(null);

export function useTalk(): Talk {
  const talk = useContext(TalkContext);
  if (!talk) {
    throw new Error('only inside Talking');
  }
  return talk;
}

export interface Said {
  /** Tells two messages with the same text apart, so that a screen reader says both. */
  at: number;
  text: string;
  tone: SaidTone;
}

/** The message that is on the screen. Null for whoever is not signed in: nothing is said to them. */
export const SaidContext = createContext<{ said: Said | null; onClose: () => void } | null>(null);
