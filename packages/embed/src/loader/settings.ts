// What the owner of the site chose: in the panel, and on the script tag.
import type { LoaderConfig } from '@website-assistant/core';
import { localeIn } from '@website-assistant/core/values';
import { WINDOW_MESSAGES, type WindowMessages } from '../messages/window-messages.ts';

export interface Settings extends LoaderConfig {
  words: WindowMessages;
  /** The distance from the corner, in pixels. */
  offset: { x: number; y: number };
  /** Null when the page decides. */
  theme: Theme | null;
}
export type Theme = 'light' | 'dark';

const DEFAULT_OFFSET = 20;
/** More than this is a mistake. */
const OFFSET_LIMIT = 400;

/** `data` is what the script tag says, such as `data-offset-x="50"`. */
export function settingsOf(
  config: LoaderConfig,
  data: DOMStringMap,
  pageLanguage: string,
): Settings {
  const { locale: wanted = pageLanguage, theme, offsetX, offsetY } = data;
  const locale = localeIn(wanted, config.locales) ?? config.locale;
  return {
    ...config,
    locale,
    words: WINDOW_MESSAGES[locale],
    offset: { x: offsetOf(offsetX), y: offsetOf(offsetY) },
    theme: theme === 'light' || theme === 'dark' ? theme : null,
  };
}

function offsetOf(text: string | undefined): number {
  const pixels = text === undefined || text === '' ? Number.NaN : Number(text);
  return pixels >= 0 && pixels < OFFSET_LIMIT ? pixels : DEFAULT_OFFSET;
}
