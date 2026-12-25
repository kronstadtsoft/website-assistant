import { words } from '../messages/messages.ts';

/** What a field says when a long text was pasted into it. It must not lose its end without a word. */
export function tooLong(text: string, most: number): string | null {
  const over = text.trim().length - most;
  return over > 0 ? words.general.tooLong(over) : null;
}
