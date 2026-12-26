import type { JSX } from 'preact';
import { Answer } from './answer.tsx';
import type { ChatTurn } from './chat-store.ts';
import { Contacts } from './contacts.tsx';
import { contactsFor, textOf } from './language.ts';
import type { View } from './view.ts';

export interface TurnProps {
  view: View;
  turn: ChatTurn;
}

/** One question, with its answer or with what stands in the way of it. */
export function Turn({ view, turn }: TurnProps): JSX.Element {
  const isNew = view.state.arrived === turn.id;
  return (
    <article class={isNew ? 'turn arrived' : 'turn'} id={turn.id}>
      <h2 class="question">{turn.question}</h2>
      {turn.answer ? (
        <Answer view={view} turn={turn} answer={turn.answer} />
      ) : (
        <Unanswered view={view} turn={turn} />
      )}
    </article>
  );
}

/** Waiting and failed share their elements, so the button keeps the focus when "Cancel" becomes "Try again". */
function Unanswered({ view, turn }: TurnProps): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words } = language;
  const isWaiting = turn.problem === null;
  return (
    <div class={isWaiting ? 'waiting' : 'problem'}>
      <p>
        {isWaiting && (
          <span class="dots">
            <i />
            <i />
            <i />
          </span>
        )}
        {textOf(turn, language)}
      </p>
      <button
        type="button"
        disabled={!isWaiting && state.isBusy}
        onClick={() => {
          if (isWaiting) {
            conversation.cancel();
          } else {
            conversation.retry(turn);
          }
        }}
      >
        {isWaiting ? words.cancel : words.retry}
      </button>
      <Contacts contacts={contactsFor(turn, site)} label={words.contact} />
    </div>
  );
}
