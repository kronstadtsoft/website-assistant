import type { PublicSite } from '@website-assistant/core';
import { localesOf } from '@website-assistant/core/values';
import type { JSX } from 'preact';
import { MESSAGES } from '../messages/messages.ts';
import { isFramed, isInPage, tellHostPage } from './host-page.ts';
import { Icon } from './icon.tsx';
import { PrivacyLink } from './privacy-link.tsx';
import { saveChat } from './save-chat.ts';
import type { View } from './view.ts';

export function Header({ view }: { view: View }): JSX.Element {
  const { site, language, state, conversation } = view;
  const { words, texts } = language;
  return (
    <header class="header">
      <div class="lights">
        <i class="work" />
      </div>
      <div class="bar">
        <Logo look={site.look} />
        <h1 class="title">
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
            class="tool"
            aria-label={words.menu}
            title={words.menu}
            aria-expanded={state.isMenuOpen}
            onClick={() => conversation.openMenu(!state.isMenuOpen)}
          >
            <Icon name="more" />
          </button>
          {state.isMenuOpen && <Menu view={view} />}
        </div>
        {isFramed && !isInPage && (
          <button
            type="button"
            class="tool"
            aria-label={words.close}
            title={words.close}
            onClick={() => tellHostPage('close')}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      <div class="welcome">
        <p>
          {wordsOf(texts.greeting ?? words.hello).map(({ 0: word, index: start }, place) => (
            <span key={start} style={{ '--i': place }}>
              {word}
            </span>
          ))}
        </p>
      </div>
    </header>
  );
}

/** Each with the space after it. They come in one after the other. */
function wordsOf(text: string): RegExpExecArray[] {
  return [...text.matchAll(/\S+\s*/gu)];
}

/** The name of the site stands beside it, so for a screen reader it says nothing new. */
function Logo({ look: { logo, logoDark } }: Pick<PublicSite, 'look'>): JSX.Element | null {
  if (logo === null) {
    return null;
  }
  return logoDark === null ? (
    <img class="logo" src={logo} alt="" />
  ) : (
    <>
      <img class="logo light" src={logo} alt="" />
      <img class="logo dark" src={logoDark} alt="" />
    </>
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
