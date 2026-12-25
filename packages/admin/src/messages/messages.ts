// The words of the panel. The Romanian ones say which keys there are; another language is another folder with the same keys.
import type { Locale } from '@website-assistant/core';
import { LOCALES, localeIn } from '@website-assistant/core/values';
import { en } from './en/en.ts';
import { ro } from './ro/ro.ts';

export type Messages = typeof ro;
export const MESSAGES: Record<Locale, Messages> = { ro, en };

const KEY = 'language';

/** Null also when this browser keeps nothing for us, which is a setting of some people. */
function remembered(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function chosen(): Locale {
  return localeIn(remembered() ?? navigator.language, LOCALES) ?? 'en';
}

/** Chosen once for the page, so that every file can simply read its words. */
export const locale = chosen();
export const words = MESSAGES[locale];

/** Loads the page again in this language. */
export function speak(language: Locale): void {
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Then the panel stays in the language of the browser.
  }
  location.reload();
}
