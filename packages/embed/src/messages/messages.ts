// The words of the chat, which shares some with its window. Each language is one file with the same keys.
import type { Locale } from '@website-assistant/core';
import { en } from './en.ts';
import { ro } from './ro.ts';
import { WINDOW_MESSAGES, type WindowMessages } from './window-messages.ts';

export type ChatMessages = typeof ro;
export type Messages = ChatMessages & WindowMessages;
export const MESSAGES: Record<Locale, Messages> = {
  ro: { ...WINDOW_MESSAGES.ro, ...ro },
  en: { ...WINDOW_MESSAGES.en, ...en },
};
