// The chat in the window or in a place on a page: its iframe, and what the visitor sees until it is there.
import { createFrame } from './frame.ts';
import type { Settings, Theme } from './settings.ts';

export interface AreaEvents {
  /** The chat works. From now on it has its own close button. */
  ready?: () => void;
  /** The visitor pressed the close button or Escape inside the chat. */
  close?: () => void;
}

export interface ChatArea {
  isReady: () => boolean;
  /** Only the first time. */
  load: (theme: Theme) => void;
  /** Puts the focus into the chat, which chooses the place itself. */
  focus: () => void;
  /** Asks this as soon as the chat is there. */
  ask: (question: string) => void;
  /** Without a chat, as at the start. */
  reset: () => void;
}

/** Fills this element. `where` is what the chat has to know about it. */
export function createChatArea(
  element: HTMLElement,
  settings: Settings,
  { where, ...events }: AreaEvents & { where: 'window' | 'page' },
): ChatArea {
  const { words } = settings;
  const status = document.createElement('p');
  status.role = 'status';
  element.append(status);
  let next: string | null = null;

  const frame = createFrame(settings, {
    ready() {
      showChat();
      events.ready?.();
      if (next !== null) {
        frame.ask(next);
        next = null;
      }
    },
    failed: showChat,
    late() {
      element.classList.add('late');
      status.textContent = words.unavailable;
    },
    close: () => events.close?.(),
  });

  /** It has its own words from now on. */
  function showChat(): void {
    element.classList.remove('empty');
    status.textContent = '';
  }

  function reset(): void {
    frame.drop();
    next = null;
    element.classList.remove('late');
    element.classList.add('empty');
    status.textContent = words.opening;
  }

  return {
    isReady: frame.isReady,
    load(theme) {
      if (!frame.isLoaded()) {
        element.style.colorScheme = theme;
        frame.load(status, { theme, where });
      }
    },
    focus: frame.focus,
    ask(question) {
      if (frame.isReady()) {
        frame.ask(question);
      } else {
        next = question;
      }
    },
    reset,
  };
}
