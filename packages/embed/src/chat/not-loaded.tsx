import type { JSX } from 'preact';
import type { Problem } from '../connection/problem.ts';
import type { Messages } from '../messages/messages.ts';
import { explain } from './language.ts';

interface NotLoadedProps {
  /** Null while it is still loading. */
  problem: Problem | null;
  words: Messages;
  onRetry: () => void;
}

/** In place of the chat, until the site and the conversation are loaded, or when they could not be. */
export function NotLoaded({ problem, words, onRetry }: NotLoadedProps): JSX.Element {
  return (
    <div class="broken">
      <output>{problem === null ? words.opening : explain(problem, words)}</output>
      {/* There is no such assistant, or it is switched off. Trying again does not help. */}
      {problem !== null && problem !== 'closed' && (
        <button type="button" onClick={onRetry}>
          {words.retry}
        </button>
      )}
    </div>
  );
}
