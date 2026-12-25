import { localesOf } from '@website-assistant/core/values';
import type { JSX } from 'preact';
import { MESSAGES } from '../messages/messages.ts';
import { isFramed, tellHostPage } from './host-page.ts';
import { Icon } from './icon.tsx';
import { PrivacyLink } from './privacy-link.tsx';
import { saveChat } from './save-chat.ts';
import type { View } from './view.ts';

export function Header({ view }: { view: View }): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words } = language;
  return (
    <header>
      <h1>
        {site.name}
        <span>{words.assistant}</span>
      </h1>
      <div
        class="more"
        onFocusOut={({ currentTarget, relatedTarget }) => {
          // Not when the focus goes nowhere, as after a press on a button in Safari.
          if (relatedTarget instanceof Node && !currentTarget.contains(relatedTarget)) {
            conversation.openMenu(false);
          }
        }}
      >
        <button
          type="button"
          class="round"
          aria-label={words.menu}
          title={words.menu}
          aria-expanded={state.isMenuOpen}
          onClick={() => conversation.openMenu(!state.isMenuOpen)}
        >
          <Icon name="more" />
        </button>
        {state.isMenuOpen && <Menu view={view} />}
      </div>
      {isFramed && (
        <button
          type="button"
          class="round"
          aria-label={words.close}
          title={words.close}
          onClick={() => tellHostPage('close')}
        >
          <Icon name="close" />
        </button>
      )}
    </header>
  );
}

function Menu({ view }: { view: View }): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words } = language;
  const { turns, isBusy, canRemove } = state;
  const otherLocales = localesOf(site).filter((locale) => locale !== language.locale);
  return (
    <div class="menu">
      <button
        type="button"
        disabled={turns.length === 0 || isBusy}
        onClick={() => conversation.startOver()}
      >
        {words.startOver}
      </button>
      <button type="button" disabled={turns.length === 0 || isBusy} onClick={() => saveChat(view)}>
        {words.save}
      </button>
      <button
        type="button"
        disabled={!canRemove.current || isBusy}
        onClick={() => conversation.openRemoval()}
      >
        {words.remove}
      </button>
      {otherLocales.map((locale) => (
        <button key={locale} type="button" lang={locale} onClick={() => conversation.speak(locale)}>
          {MESSAGES[locale].language}
        </button>
      ))}
      <PrivacyLink view={view} />
    </div>
  );
}
