import type { JSX } from 'preact';
import { Icon } from './icon.tsx';
import { PrivacyLink } from './privacy-link.tsx';
import { RemovePrevious } from './removal.tsx';
import type { View } from './view.ts';

/** The notice that this is AI stays above the conversation. The rest is there until the first question. */
export function Intro({ view }: { view: View }): JSX.Element {
  const { site, language, state } = view;
  const { words, texts } = language;
  return (
    <>
      <p class="scope">
        <strong class="notice">{words.notice}</strong> {texts.scope}
      </p>
      {state.turns.length === 0 && (
        <section class="intro">
          {texts.suggestions.length > 0 && <Suggestions view={view} />}
          {state.canRemove.previous && <RemovePrevious view={view} />}
          <p class="small">
            {words.kept(site.retentionDays)} <PrivacyLink view={view} />
          </p>
        </section>
      )}
    </>
  );
}

function Suggestions({ view: { language, conversation } }: { view: View }): JSX.Element {
  const { words, texts } = language;
  return (
    <div class="suggestions">
      <h2>{words.suggestions}</h2>
      <ul>
        {texts.suggestions.map((question, index) => (
          <li key={question} style={{ '--i': index }}>
            <button
              type="button"
              class="suggestion"
              onClick={() => {
                conversation.ask(question);
              }}
            >
              <span>{question}</span>
              <Icon name="send" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
