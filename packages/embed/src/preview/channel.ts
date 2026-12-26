// How the panel shows a look before it is saved: in the real chat, on a page like that of a website. The panel holds the
// page in a frame, and the page holds the chat in another one. Each asks the window around it, and hears of every change.
import type { SiteSettings } from '@website-assistant/core';
import { isObject } from '../checks.ts';

export interface Preview {
  settings: SiteSettings;
  /** Whether the website is dark. */
  isDark: boolean;
  /** Whether the window with the chat is open. */
  isOpen: boolean;
  /** Whether nobody has asked anything yet. */
  isNew: boolean;
  /** Where the pictures and the fonts are, such as `/files/`. */
  files: string;
}

const ASK = 'websiteAssistantPreview?';
const ANSWER = 'websiteAssistantPreview';

/** For the page inside a frame. */
export function hearPreview(show: (preview: Preview) => void): void {
  addEventListener('message', ({ origin, source, data }: MessageEvent<unknown>) => {
    if (origin === location.origin && source === globalThis.parent && isAnswer(data)) {
      show(data[ANSWER]);
    }
  });
  globalThis.parent.postMessage(ASK, location.origin);
}

/** Tells the frame that asks what to show. It can ask before there is something, or again after it was loaded again. */
export function tellPreview(): Telling {
  let frame: MessageEventSource | null = null;
  let latest: Preview | null = null;

  function answer(): void {
    if (latest) {
      frame?.postMessage({ [ANSWER]: latest }, { targetOrigin: location.origin });
    }
  }
  function hear({ origin, source, data }: MessageEvent<unknown>): void {
    if (origin === location.origin && data === ASK) {
      frame = source;
      answer();
    }
  }

  addEventListener('message', hear);
  return {
    tell(preview) {
      latest = preview;
      answer();
    },
    stop: () => removeEventListener('message', hear),
  };
}

export interface Telling {
  tell: (preview: Preview) => void;
  stop: () => void;
}

/** Only our own pages can say it, so it is what it says. */
function isAnswer(data: unknown): data is Record<typeof ANSWER, Preview> {
  return isObject(data) && ANSWER in data;
}
