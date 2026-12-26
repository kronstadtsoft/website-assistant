// The page of the site around the iframe. The chat can also run on its own in a tab.
import { isSignal, questionIn, type Signal, send } from '../signals.ts';

export const isFramed = globalThis.parent !== globalThis.window;
/** A part of a page, and not a window over it. So nobody can close it, and whoever scrolls goes on past it. */
export const isInPage = isFramed && new URL(location.href).searchParams.get('in') === 'page';

/** The words are not secret, so any page may hear them. */
export function tellHostPage(signal: Signal): void {
  if (isFramed) {
    send(globalThis.parent, signal, '*');
  }
}

/** What the page says: that it opened the window, or what the visitor asked there. */
export function listenToHostPage(opened: () => void, asked: (question: string) => void): void {
  addEventListener('message', ({ source, data }: MessageEvent<unknown>) => {
    if (source !== globalThis.parent) {
      return;
    }
    const question = questionIn(data);
    if (question !== null) {
      asked(question);
    }
    if (isSignal(data, 'opened')) {
      opened();
    }
  });
}
