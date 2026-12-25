// The chat page. It runs in an iframe on the site, or on its own in a tab.
import type { Locale } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { LOCALES, localeIn, localesOf } from '@website-assistant/core/values';
import { type ComponentChildren, render } from 'preact';
import { textColorOn } from '../color.ts';
import { connect } from '../connection/connection.ts';
import { type Problem, problemOf } from '../connection/problem.ts';
import { createRequests } from '../connection/requests.ts';
import { MESSAGES } from '../messages/messages.ts';
import { openTabStorage } from '../storage.ts';
import { Chat } from './chat.tsx';
import { type Conversation, createConversation } from './conversation.ts';
import { saysOpened, tellHostPage } from './host-page.ts';
import { LANGUAGE_KEY, languageOf } from './language.ts';
import { NotLoaded } from './not-loaded.tsx';
import { screen } from './screen.ts';

const { searchParams, pathname } = new URL(location.href);
/** The address is `/c/<site>`. */
const siteId = pathname.split('/').at(2) ?? '';
const page = document.documentElement;
/** A screen reader says only what changes after the page is shown, so what is said first waits this long. */
const SHOWN_MS = 100;
const storage = openTabStorage();
const connection = connect(siteId, createRequests(siteId), storage);
/** Null until the site is loaded. */
let conversation: Conversation | null = null;

function draw(locale: Locale, title: string, content: ComponentChildren): void {
  const focused = document.activeElement;
  page.lang = locale;
  document.title = title;
  render(content, must(document.querySelector('#app')));
  if (document.activeElement !== focused) {
    screen.recoverFocus();
  }
}

async function start(): Promise<void> {
  const wanted = storage.text(LANGUAGE_KEY) ?? searchParams.get('lang') ?? navigator.language;
  // The languages of this site are not known yet.
  const early = localeIn(wanted, LOCALES) ?? 'en';
  drawNoChat(early, null);
  try {
    const [site, history] = await Promise.all([connection.site(), connection.history()]);
    page.style.setProperty('--color', site.color);
    page.style.setProperty('--on', textColorOn(site.color));
    const locale = localeIn(wanted, localesOf(site)) ?? site.locale;
    const chat = createConversation({ site, locale, history, connection, storage, screen });
    chat.listen((state) => {
      const language = languageOf(site, state.locale);
      const view = { site, language, state, conversation: chat };
      draw(state.locale, language.words.frame(site.name), <Chat view={view} />);
    });
    chat.start();
    conversation = chat;
    setTimeout(() => {
      void chat.resume();
    }, SHOWN_MS);
  } catch (error) {
    tellHostPage('failed');
    drawNoChat(early, problemOf(error));
  }
}

function retry(): void {
  void start();
}

function drawNoChat(locale: Locale, problem: Problem | null): void {
  const words = MESSAGES[locale];
  draw(locale, words.assistant, <NotLoaded problem={problem} words={words} onRetry={retry} />);
}

addEventListener('keydown', ({ key, isComposing }) => {
  if (key === 'Escape' && !isComposing && conversation?.goBack() !== true) {
    tellHostPage('close');
  }
});
// Safari gives a page inside another site no focus until the visitor does something in it. So the first letter brings the
// cursor along, and lands in the field.
addEventListener('keydown', (event) => {
  const state = conversation?.state();
  if (state?.isMenuOpen === false && !state.isRemovalOpen) {
    screen.pressed(event);
  }
});
addEventListener('pointerdown', ({ target }) => {
  const isInMenu = target instanceof Element && target.closest('.more') !== null;
  if (conversation?.state().isMenuOpen === true && !isInMenu) {
    conversation.openMenu(false);
  }
});
addEventListener('message', (event) => {
  if (saysOpened(event)) {
    screen.focus();
  }
});
const theme = searchParams.get('theme');
if (theme === 'light' || theme === 'dark') {
  page.style.colorScheme = theme;
}
void start();
