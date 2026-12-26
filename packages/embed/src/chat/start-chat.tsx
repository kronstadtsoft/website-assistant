// Puts the chat on the page, and keeps it there.
import type { Locale } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { LOCALES, localeIn, localesOf } from '@website-assistant/core/values';
import { type ComponentChildren, render } from 'preact';
import { connect } from '../connection/connection.ts';
import { type Problem, problemOf } from '../connection/problem.ts';
import type { Requests } from '../connection/requests.ts';
import { MESSAGES } from '../messages/messages.ts';
import { isDarkScheme } from '../scheme.ts';
import type { TabStorage } from '../storage.ts';
import { Chat } from './chat.tsx';
import { type Conversation, createConversation } from './conversation.ts';
import { listenToHostPage, tellHostPage } from './host-page.ts';
import { LANGUAGE_KEY, languageOf } from './language.ts';
import { NotLoaded } from './not-loaded.tsx';
import { screen } from './screen.ts';

interface Source {
  /** Of the site. */
  id: string;
  requests: Requests;
  storage: TabStorage;
}

const page = document.documentElement;
const { searchParams } = new URL(location.href);
/** A screen reader says only what changes after the page is shown, so what is said first waits this long. */
const SHOWN_MS = 100;
/** As long as `motion.css` takes to bring everything in. */
const ARRIVAL_MS = 1500;

/** Returns what loads the site and the conversation again. */
export function startChat({ id, requests, storage }: Source): () => void {
  const connection = connect(id, requests, storage);
  /** Null until the site is loaded. */
  let conversation: Conversation | null = null;

  async function load(): Promise<void> {
    const wanted = storage.text(LANGUAGE_KEY) ?? searchParams.get('lang') ?? navigator.language;
    // The languages of this site are not known yet.
    const early = localeIn(wanted, LOCALES) ?? 'en';
    drawNoChat(early, null, start);
    try {
      const [site, history] = await Promise.all([connection.site(), connection.history()]);
      const locale = localeIn(wanted, localesOf(site)) ?? site.locale;
      const chat = createConversation({ site, locale, history, connection, storage, screen });
      chat.listen((state) => {
        const language = languageOf(site, state.locale);
        const view = { site, language, state, conversation: chat };
        draw(state.locale, language.words.frame(site.name), <Chat view={view} />);
      });
      chat.start();
      arrive();
      conversation = chat;
      setTimeout(() => {
        void chat.resume();
      }, SHOWN_MS);
    } catch (error) {
      tellHostPage('failed');
      drawNoChat(early, problemOf(error), start);
    }
  }
  function start(): void {
    void load();
  }

  followTheme();
  listenToKeys(() => conversation);
  addEventListener('pointerdown', ({ target }) => {
    const isInMenu = target instanceof Element && target.closest('.more') !== null;
    if (conversation?.state().isMenuOpen === true && !isInMenu) {
      conversation.openMenu(false);
    }
  });
  listenToHostPage(screen.focus, (question) => {
    // While another answer is on its way, it waits in the field.
    if (conversation?.ask(question) === false) {
      conversation.write(question);
    }
  });
  start();
  return start;
}

/** Only the first time. Later the same things are drawn again, and stay where they are. */
function arrive(): void {
  page.classList.add('arriving');
  setTimeout(() => page.classList.remove('arriving'), ARRIVAL_MS);
}

function draw(locale: Locale, title: string, content: ComponentChildren): void {
  const focused = document.activeElement;
  page.lang = locale;
  document.title = title;
  render(content, must(document.querySelector('#app')));
  if (document.activeElement !== focused) {
    screen.recoverFocus();
  }
}

function drawNoChat(locale: Locale, problem: Problem | null, onRetry: () => void): void {
  const words = MESSAGES[locale];
  draw(locale, words.assistant, <NotLoaded problem={problem} words={words} onRetry={onRetry} />);
}

function listenToKeys(conversation: () => Conversation | null): void {
  addEventListener('keydown', ({ key, isComposing }) => {
    if (key === 'Escape' && !isComposing && conversation()?.goBack() !== true) {
      tellHostPage('close');
    }
  });
  // Safari gives a page inside another site no focus until the visitor does something in it. So the first letter brings
  // the cursor along, and lands in the field.
  addEventListener('keydown', (event) => {
    const state = conversation()?.state();
    if (state?.isMenuOpen === false && !state.isRemovalOpen) {
      screen.pressed(event);
    }
  });
}

/** The page around the chat knows if it is dark. On its own in a tab, the chat does what its look says. */
function followTheme(): void {
  const prefersDark = matchMedia('(prefers-color-scheme:dark)');
  const theme = searchParams.get('theme');
  if (theme === 'light' || theme === 'dark') {
    page.style.colorScheme = theme;
  }
  // A style sheet cannot ask for the scheme, and a logo can have a picture for each.
  function mark(): void {
    const isDark = isDarkScheme(getComputedStyle(page).colorScheme, prefersDark.matches);
    page.dataset['theme'] = isDark ? 'dark' : 'light';
  }
  prefersDark.addEventListener('change', mark);
  mark();
}
