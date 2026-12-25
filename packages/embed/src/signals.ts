// The few words that the page with the button and the chat inside its iframe say to each other.
import { isObject } from './checks.ts';

/** The chat says that it is there, that it could not load, or that the visitor closes it. The page says that it opened the window. */
export type Signal = 'ready' | 'failed' | 'close' | 'opened';

export function send(target: Window, signal: Signal, origin: string): void {
  target.postMessage({ websiteAssistant: signal }, origin);
}

/** Anybody can send a message to a window, so it can be anything. */
export function isSignal(message: unknown, signal: Signal): boolean {
  return isObject(message) && Reflect.get(message, 'websiteAssistant') === signal;
}
