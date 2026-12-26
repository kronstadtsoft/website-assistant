// The button and the window together, and what opens them.
import { createOpenButton } from './button.ts';
import { createChatWindow } from './chat-window.ts';
import { createHost, type Host } from './host.ts';
import { listenToPage } from './openers.ts';
import { createPlaces, type Place } from './places.ts';
import type { Settings } from './settings.ts';
import { themeOfPage } from './theme.ts';

export interface Assistant {
  /** Opens or closes the window by itself, and does not ask for the focus. */
  show: () => void;
  hide: () => void;
  /** Colours, sizes and the place on the page, while everything goes on. */
  dress: Host['dress'];
  /** The page itself has a place for the chat. As long as it shows one, there is no button and no window. */
  placeChanged: (place: Place) => void;
  leave: () => void;
}

export function createAssistant(settings: Settings): Assistant {
  const host = createHost(settings);
  const button = createOpenButton(settings);
  const places = createPlaces();
  /** What somebody pressed. They are there again after they closed the window. */
  let opener: HTMLElement | null = null;
  host.use(settings.theme ?? themeOfPage());
  const chat = createChatWindow(settings, host, () => {
    comeBack();
    if (opener) {
      focusFirst(opener, button);
    }
    opener = null;
  });

  function open(from: HTMLElement | null, question: string): void {
    const place = places.shown();
    if (place) {
      place.open();
    } else {
      opener = from;
      chat.open();
      // Only now. A window that opens when nothing has the focus takes the focus away from the chat when it closes.
      giveWay();
    }
    if (question.trim() !== '') {
      (place ?? chat).ask(question);
    }
  }
  function giveWay(): void {
    button.hidden = true;
    button.classList.remove('new');
  }
  function comeBack(): void {
    button.hidden = chat.element.open || places.shown() !== undefined;
  }
  function startAfresh(): void {
    // The page has changed, so the focus stays where it is.
    opener = null;
    chat.reset();
    comeBack();
  }

  button.addEventListener('click', () => {
    open(button, '');
  });
  const stopListening = listenToPage(open);
  if (settings.look.shape !== 'none') {
    host.root.append(button);
  }
  host.root.append(chat.element);
  host.stayOnPage(startAfresh);

  return {
    show() {
      chat.show();
      giveWay();
    },
    hide: chat.close,
    dress: host.dress,
    placeChanged(place) {
      places.note(place);
      if (places.shown()) {
        startAfresh();
      } else {
        comeBack();
      }
    },
    leave() {
      stopListening();
      host.leave();
    },
  };
}

/** The page can have hidden or dropped what they pressed, such as a link in a menu. */
function focusFirst(opener: HTMLElement, button: HTMLElement): void {
  opener.focus();
  if (!opener.matches(':focus')) {
    button.focus();
  }
}
