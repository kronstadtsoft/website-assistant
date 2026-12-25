// The page of the site around the iframe. The chat can also run on its own in a tab.
import { isSignal, type Signal, send } from '../signals.ts';

export const isFramed = globalThis.parent !== globalThis.window;

/** The words are not secret, so any page may hear them. */
export function tellHostPage(signal: Signal): void {
  if (isFramed) {
    send(globalThis.parent, signal, '*');
  }
}

export function saysOpened({ source, data }: MessageEvent<unknown>): boolean {
  return source === globalThis.parent && isSignal(data, 'opened');
}
