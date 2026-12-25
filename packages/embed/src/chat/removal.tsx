import type { JSX } from 'preact';
import type { Messages } from '../messages/messages.ts';
import type { View } from './view.ts';

/** Asks once more before the conversation is deleted. */
export function RemoveQuestion({ view }: { view: View }): JSX.Element {
  const { language, state, conversation } = view;
  const { words } = language;
  return (
    <div class="ask" role="alertdialog" aria-labelledby="ask" aria-busy={state.isRemoving}>
      <p id="ask">{words.removeAsk}</p>
      {state.notRemoved === 'current' && <RemoveFailed words={words} />}
      <div>
        <button
          type="button"
          class="danger"
          onClick={() => {
            void conversation.remove('current');
          }}
        >
          {words.removeYes}
        </button>
        <button
          type="button"
          ref={focusOnce}
          onClick={() => {
            conversation.goBack();
          }}
        >
          {words.removeNo}
        </button>
      </div>
    </div>
  );
}

/** The conversations from before "New conversation" are still on the server, and can be deleted here. */
export function RemovePrevious({ view }: { view: View }): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words } = language;
  return (
    <div class="before">
      <p>{words.before(site.retentionDays)}</p>
      {state.notRemoved === 'previous' && <RemoveFailed words={words} />}
      <button
        type="button"
        onClick={() => {
          void conversation.remove('previous');
        }}
      >
        {words.beforeRemove}
      </button>
    </div>
  );
}

function RemoveFailed({ words }: { words: Messages }): JSX.Element {
  return (
    <p class="wrong" role="alert">
      {words.removeFailed}
    </p>
  );
}

/** The question replaces the menu that had the focus. The safe answer gets it, when it comes on the page. */
function focusOnce(button: HTMLButtonElement | null): void {
  button?.focus();
}
