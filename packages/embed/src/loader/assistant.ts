// The button and the window together, and what opens them.
import { createOpenButton } from './button.ts';
import { createChatWindow } from './chat-window.ts';
import { createHost, type Host } from './host.ts';
import type { Settings } from './settings.ts';
import { themeOfPage } from './theme.ts';

/** What the website itself can put on a button or a link. */
const OWN_BUTTON = '[data-assistant-open]';

export interface Assistant {
  /** Opens or closes the window by itself, and does not ask for the focus. */
  show: () => void;
  hide: () => void;
  /** Colours, sizes and the place on the page, while everything goes on. */
  dress: Host['dress'];
  leave: () => void;
}

export function createAssistant(settings: Settings): Assistant {
  const host = createHost(settings);
  const button = createOpenButton(settings);
  /** What somebody pressed. They are there again after they closed the window. */
  let opener: HTMLElement | null = null;
  host.use(settings.theme ?? themeOfPage());
  const chat = createChatWindow(settings, host, () => {
    button.hidden = false;
    if (opener) {
      opener.focus();
      // The page can have hidden or dropped what they pressed, such as a link in a menu.
      if (!opener.matches(':focus')) {
        button.focus();
      }
    }
    opener = null;
  });

  function open(from: HTMLElement): void {
    opener = from;
    chat.open();
    // Only now. A window that opens when nothing has the focus takes the focus away from the chat when it closes.
    button.hidden = true;
  }
  function openFromPage(event: MouseEvent): void {
    const { target } = event;
    const own = target instanceof Element ? target.closest<HTMLElement>(OWN_BUTTON) : null;
    if (own) {
      event.preventDefault();
      open(own);
    }
  }

  button.addEventListener('click', () => {
    open(button);
  });
  document.addEventListener('click', openFromPage);
  if (settings.look.shape !== 'none') {
    host.root.append(button);
  }
  host.root.append(chat.element);
  host.stayOnPage(() => {
    chat.reset();
    button.hidden = false;
  });

  return {
    show() {
      chat.show();
      button.hidden = true;
    },
    hide: chat.close,
    dress: host.dress,
    leave() {
      document.removeEventListener('click', openFromPage);
      host.leave();
    },
  };
}
