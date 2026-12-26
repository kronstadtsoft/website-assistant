// A window that is the whole screen on a small screen. On a large one, the page beside it stays usable.
import { growFrom } from './growth.ts';
import type { Host } from './host.ts';
import { followVisiblePart } from './visible-part.ts';

const SMALL_SCREEN = '(max-width:480px),(max-height:480px)';

export interface Dialog {
  element: HTMLDialogElement;
  show: () => void;
  close: () => void;
}

export function createDialog(host: Host, closed: () => void): Dialog {
  const element = document.createElement('dialog');
  const smallScreen = matchMedia(SMALL_SCREEN);
  followVisiblePart(element);

  function show(): void {
    host.undoZoom();
    element.classList.toggle('full', smallScreen.matches);
    if (smallScreen.matches) {
      // The browser keeps the visitor out of the page behind.
      element.showModal();
    } else {
      element.show();
    }
    growFrom(host.root.querySelector<HTMLElement>('.button'), element);
  }

  function close(): void {
    element.close();
  }

  element.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') {
      close();
    }
  });
  element.addEventListener('close', () => {
    // After a new size of the screen, it is open again by now.
    if (!element.open) {
      closed();
    }
  });
  smallScreen.addEventListener('change', () => {
    // A page can have dropped it, and what is not on a page cannot be shown.
    if (element.open && element.isConnected) {
      const focused = host.root.activeElement;
      close();
      show();
      if (focused instanceof HTMLElement) {
        focused.focus();
      }
    }
  });

  return { element, show, close };
}
