import type { JSX } from 'preact';
import { Icon } from './icon.tsx';
import { isTouch } from './screen.ts';
import { createSendKey } from './send-key.ts';
import type { View } from './view.ts';

/** From here on, the visitor sees how much they can still write. */
const NEAR_LIMIT = 100;
const GROWS_ALONE = CSS.supports('field-sizing', 'content');

const sendKey = createSendKey();

export function Composer({ view }: { view: View }): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words, texts } = language;
  const question = texts.field ?? words.question;
  const { draft } = state;
  const { length } = draft.trim();
  const left = site.maxQuestion - length;
  const isNearLimit = left < NEAR_LIMIT;
  return (
    <form
      class="form"
      onSubmit={(event) => {
        event.preventDefault();
        conversation.send();
      }}
    >
      <div class="field">
        <textarea
          // A new function each time, so that it runs after every drawing.
          ref={GROWS_ALONE ? null : (field) => fitToText(field)}
          rows={1}
          value={draft}
          aria-label={question}
          placeholder={question}
          aria-invalid={left < 0}
          aria-describedby={isNearLimit ? 'left' : undefined}
          onInput={(event) => conversation.write(event.currentTarget.value)}
          onCompositionEnd={(event) => sendKey.endWord(event)}
          onKeyDown={(event) => {
            // On a phone Enter only starts a new line.
            if (sendKey.isPressed(event) && !isTouch) {
              event.preventDefault();
              conversation.send();
            }
          }}
        />
        <button
          type="submit"
          class="send"
          aria-label={words.send}
          title={words.send}
          disabled={length === 0 || left < 0 || state.isBusy}
        >
          <Icon name="send" />
        </button>
      </div>
      {isNearLimit && (
        <p id="left" class={left < 0 ? 'small wrong' : 'small'}>
          {words.left(left)}
        </p>
      )}
    </form>
  );
}

/** As tall as its text, up to what the style sheet allows. */
function fitToText(field: HTMLTextAreaElement | null): void {
  if (field) {
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }
}
