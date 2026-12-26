// The window that the button opens: the iframe with the chat, and what the visitor sees until it is there.
import { createButton } from './button.ts';
import { createDialog } from './dialog.ts';
import { createFrame } from './frame.ts';
import type { Host } from './host.ts';
import type { Settings } from './settings.ts';
import { themeOfPage } from './theme.ts';

export interface ChatWindow {
  element: HTMLElement;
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
  const status = document.createElement('p');
  status.role = 'status';
  // The chat has its own close button. This one is for the time before it is there, or when it never comes.
  const closeButton = createButton('close', 'close');
  closeButton.ariaLabel = words.close;

  const { element, show: showDialog, close } = createDialog(host, whenClosed);
  prepare(element, words.frame(name));
  element.append(status, closeButton);
  closeButton.addEventListener('click', close);

  const frame = createFrame(settings, {
    ready() {
      // Who went on working on the page is left alone.
      const hasFocus = host.root.activeElement !== null;
      showChat();
      closeButton.hidden = true;
      if (element.open && hasFocus) {
        frame.focus();
      }
    },
    failed: showChat,
    late() {
      element.classList.add('late');
      status.textContent = words.unavailable;
    },
    close,
  });

  /** It has its own words from now on. */
  function showChat(): void {
    element.classList.remove('empty');
    status.textContent = '';
  }

  function whenClosed(): void {
    if (!frame.isReady()) {
      reset();
    }
    closed();
  }

  function reset(): void {
    frame.drop();
    element.removeAttribute('open');
    element.classList.remove('late');
    element.classList.add('empty');
    status.textContent = words.opening;
    closeButton.hidden = false;
  }

  function show(): void {
    if (!frame.isLoaded()) {
      const theme = settings.theme ?? themeOfPage();
      host.use(theme);
      frame.load(status, theme);
    }
    showDialog();
    const focused = host.root.activeElement;
    if (focused instanceof HTMLElement) {
      focused.blur();
    }
  }

  function open(): void {
    show();
    if (frame.isReady()) {
      frame.focus();
    } else {
      // Not the close button. Who already writes would press it with the first space.
      element.focus();
    }
  }

  return { element, open, show, close, reset };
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
