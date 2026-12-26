// The few words that the page with the button and the chat inside its iframe say to each other.
import { isObject } from './checks.ts';

/** The chat says that it is there, that it could not load, or that the visitor closes it. The page says that it opened the window. */
export type Signal = 'ready' | 'failed' | 'close' | 'opened';

export function send(target: Window, signal: Signal, origin: string): void {
  target.postMessage({ websiteAssistant: signal }, origin);
}

/** A question that the visitor asked on the page, with a button or a form of the website. */
export function sendQuestion(target: Window, question: string, origin: string): void {
  target.postMessage({ websiteAssistantQuestion: question }, origin);
}

export function questionIn(message: unknown): string | null {
  const question: unknown = isObject(message) && Reflect.get(message, 'websiteAssistantQuestion');
  return typeof question === 'string' ? question : null;
}

/** Anybody can send a message to a window, so it can be anything. */
export function isSignal(message: unknown, signal: Signal): boolean {
  return isObject(message) && Reflect.get(message, 'websiteAssistant') === signal;
}
