// The window that the button opens.
import { createButton } from './button.ts';
import { type ChatArea, createChatArea } from './chat-area.ts';
import { createDialog } from './dialog.ts';
import type { Host } from './host.ts';
import type { Settings } from './settings.ts';
import { themeOfPage } from './theme.ts';

export interface ChatWindow extends Pick<ChatArea, 'ask'> {
  element: HTMLDialogElement;
  /** For whoever pressed a button. The focus goes into the chat. */
  open: () => void;
  /** Without the focus. */
  show: () => void;
  close: () => void;
  /** Closed and without a chat, as at the start. */
  reset: () => void;
}

export function createChatWindow(settings: Settings, host: Host, closed: () => void): ChatWindow {
  const { words, name } = settings;
  // The chat has its own close button. This one is for the time before it is there, or when it never comes.
  const closeButton = createButton('close', 'close');
  closeButton.ariaLabel = words.close;

  const { element, show: showDialog, close } = createDialog(host, whenClosed);
  prepare(element, words.frame(name));
  const area = createChatArea(element, settings, {
    where: 'window',
    ready() {
      // Who went on working on the page is left alone.
      const hasFocus = host.root.activeElement !== null;
      closeButton.hidden = true;
      if (element.open && hasFocus) {
        area.focus();
      }
    },
    close,
  });
  element.append(closeButton);
  closeButton.addEventListener('click', close);

  function whenClosed(): void {
    if (!area.isReady()) {
      reset();
    }
    closed();
  }

  function reset(): void {
    // Not only without its attribute: over the whole screen, it would still keep the visitor out of the page.
    close();
    area.reset();
    closeButton.hidden = false;
  }

  function show(): void {
    const theme = settings.theme ?? themeOfPage();
    host.use(theme);
    area.load(theme);
    showDialog();
    const focused = host.root.activeElement;
    if (focused instanceof HTMLElement) {
      focused.blur();
    }
  }

  function open(): void {
    show();
    if (area.isReady()) {
      area.focus();
    } else {
      // Not the close button. Who already writes would press it with the first space.
      element.focus();
    }
  }

  return { element, open, show, close, reset, ask: area.ask };
}

function prepare(element: HTMLElement, name: string): void {
  element.className = 'window';
  element.ariaLabel = name;
  element.tabIndex = -1;
  element.addEventListener('keydown', (event) => {
    // Who already writes would scroll the page behind with every space.
    if (event.target === element && event.key === ' ') {
      event.preventDefault();
    }
  });
}
