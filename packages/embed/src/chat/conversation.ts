// What a visitor can do with the chat. It draws nothing, and leaves the focus and the scrolling to the `Screen`.
import type { Locale, PublicSite } from '@website-assistant/core';
import type { Connection, Which } from '../connection/connection.ts';
import { MESSAGES } from '../messages/messages.ts';
import { type Asking, createAsking } from './asking.ts';
import {
  type ChatStore,
  type ChatStoreDeps,
  createChatStore,
  isBeingAnswered,
} from './chat-store.ts';
import { LANGUAGE_KEY } from './language.ts';
import { createRating, type Rating } from './rating.ts';
import type { Screen } from './screen.ts';

/** What can lie over the chat: its menu, and the question whether to delete the conversation. */
interface Menu {
  openMenu: (isMenuOpen: boolean) => void;
  /** Asks first if the conversation should really be deleted. */
  openRemoval: () => void;
  /** Closes whatever is open, but not while the conversation is being deleted. False when nothing was open. */
  goBack: () => boolean;
}

export interface Conversation extends Pick<ChatStore, 'state' | 'listen'>, Asking, Menu, Rating {
  /** The chat is on the page. */
  start: () => void;
  /** Keeps what is written in the field. */
  write: (draft: string) => void;
  /** While another answer is on its way, it waits in the field, but not in place of what the visitor writes there. */
  askFromPage: (question: string) => void;
  speak: (locale: Locale) => void;
  startOver: () => void;
  remove: (which: Which) => Promise<void>;
  /** Goes to the answer that arrived out of view. */
  showBelow: () => void;
}

export interface ConversationDeps extends ChatStoreDeps {
  site: PublicSite;
  connection: Connection;
  screen: Screen;
}

const CLOSED = { isMenuOpen: false, isRemovalOpen: false };
const EMPTY = { ...CLOSED, turns: [], below: null, isRemoving: false, notRemoved: null };

export function createConversation(deps: ConversationDeps): Conversation {
  const { connection, storage, screen } = deps;
  const store = createChatStore(deps);
  const { state, listen, change } = store;
  const asking = createAsking(store, deps);

  return {
    state,
    listen,
    ...asking,
    ...createMenu(store, screen),
    ...createRating(store, connection),
    start() {
      screen.start(() => {
        const { below } = state();
        if (below !== null && screen.isInView(below)) {
          change({ below: null });
        }
      });
    },
    write: (draft) => change({ draft }),
    askFromPage(question) {
      const { turns, draft } = state();
      // Somebody can press a button twice.
      const isOnItsWay = turns.some(
        (turn) => isBeingAnswered(turn) && turn.question === question.trim(),
      );
      if (!isOnItsWay && !asking.ask(question) && draft === '') {
        change({ draft: question });
      }
    },
    speak(locale) {
      storage.keepText(LANGUAGE_KEY, locale);
      change({ ...CLOSED, locale });
      screen.focusMenu();
    },
    startOver() {
      if (!state().isRemoving) {
        connection.startOver();
        change(EMPTY);
        screen.focus();
      }
    },
    async remove(which) {
      if (state().isRemoving) {
        return;
      }
      const isCurrent = which === 'current';
      if (isCurrent) {
        // The answer to a question on its way would have no place any more.
        asking.cancel();
      }
      // The message goes away first, so that a screen reader reads it again after a second failure.
      change({ isRemoving: isCurrent, notRemoved: null });
      if (await works(connection.remove(which))) {
        const { removed, beforeRemoved } = MESSAGES[state().locale];
        change(isCurrent ? { ...EMPTY, spoken: removed } : { spoken: beforeRemoved });
        screen.focus();
      } else {
        change({ isRemoving: false, notRemoved: which });
      }
    },
    showBelow() {
      const { below } = state();
      if (below !== null) {
        screen.show(below);
        change({ below: null });
        screen.recoverFocus();
      }
    },
  };
}

function createMenu({ state, change }: ChatStore, screen: Screen): Menu {
  return {
    openMenu: (isMenuOpen) => change({ isMenuOpen }),
    openRemoval: () => change({ isMenuOpen: false, isRemovalOpen: true, notRemoved: null }),
    goBack() {
      const { isMenuOpen, isRemovalOpen, isRemoving } = state();
      const wasOpen = isMenuOpen || isRemovalOpen;
      if (wasOpen && !isRemoving) {
        change(CLOSED);
        screen.focusMenu();
      }
      return wasOpen;
    },
  };
}

async function works(request: Promise<void>): Promise<boolean> {
  try {
    await request;
    return true;
  } catch {
    return false;
  }
}
