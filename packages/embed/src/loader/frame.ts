// The iframe with the chat: how it loads, and what it and the page say to each other.
import { isSignal, send, sendQuestion } from '../signals.ts';
import type { Settings, Theme } from './settings.ts';

/** After this time the visitor reads that the chat did not come. */
const PATIENCE_MS = 10_000;

export interface FrameEvents {
  /** The chat works. From now on it has its own close button. */
  ready: () => void;
  /** The chat could not load its data, and says so itself. */
  failed: () => void;
  /** Nothing has come for a while. */
  late: () => void;
  /** The visitor pressed the close button or Escape inside the chat. */
  close: () => void;
}

export interface ChatFrame {
  isReady: () => boolean;
  /** Starts to load the chat, right after this element. */
  load: (before: Element, how: { theme: Theme; where: 'window' | 'page' }) => void;
  isLoaded: () => boolean;
  /** Puts the focus into the chat, which chooses the place itself. */
  focus: () => void;
  /** Only once it is ready. */
  ask: (question: string) => void;
  /** Takes the chat away, so that the next `load` starts afresh. */
  drop: () => void;
}

export function createFrame(settings: Settings, events: FrameEvents): ChatFrame {
  const { origin, id, name, locale, words } = settings;
  let frame: HTMLIFrameElement | null = null;
  let isReady = false;
  let patience = 0;

  function hear({ origin: from, source, data }: MessageEvent<unknown>): void {
    if (from !== origin || !frame || source !== frame.contentWindow) {
      return;
    }
    if (isSignal(data, 'close')) {
      events.close();
    }
    if (isSignal(data, 'failed')) {
      clearTimeout(patience);
      events.failed();
    }
    if (isSignal(data, 'ready')) {
      clearTimeout(patience);
      isReady = true;
      events.ready();
    }
  }

  return {
    isLoaded: () => frame !== null,
    isReady: () => isReady,
    load(before, { theme, where }) {
      frame = document.createElement('iframe');
      frame.title = words.frame(name);
      frame.src = `${origin}/c/${id}?lang=${locale}&theme=${theme}&in=${where}`;
      before.after(frame);
      addEventListener('message', hear);
      patience = setTimeout(events.late, PATIENCE_MS);
    },
    focus() {
      if (frame?.contentWindow) {
        // Whoever wants to show it has already begun to scroll there.
        frame.focus({ preventScroll: true });
        send(frame.contentWindow, 'opened', origin);
      }
    },
    ask(question) {
      if (frame?.contentWindow) {
        sendQuestion(frame.contentWindow, question, origin);
      }
    },
    drop() {
      clearTimeout(patience);
      // A page can have a new place with every view, and each would stay in the memory.
      removeEventListener('message', hear);
      frame?.remove();
      frame = null;
      isReady = false;
    },
  };
}
