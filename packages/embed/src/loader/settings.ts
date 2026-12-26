// What the owner of the site chose: in the panel, and on the script tag, which comes first.
import type { LoaderConfig } from '@website-assistant/core';
import { LOOK_SIZES } from '@website-assistant/core/look/choices';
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

const THEMES: readonly Theme[] = ['light', 'dark'];

/** `data` is what the script tag says, such as `data-offset-x="50"`. */
export function settingsOf(
  config: LoaderConfig,
  data: DOMStringMap,
  pageLanguage: string,
): Settings {
  const { open, look } = config;
  const { locale: wanted = pageLanguage, theme, offsetX, offsetY } = data;
  const locale = localeIn(wanted, config.locales) ?? config.locale;
  const words = WINDOW_MESSAGES[locale];
  return {
    ...config,
    locale,
    words: { ...words, open: open[locale] ?? words.open },
    offset: { x: offsetOf(offsetX, look.offset.x), y: offsetOf(offsetY, look.offset.y) },
    theme: THEMES.find((one) => one === theme) ?? THEMES.find((one) => one === look.mode) ?? null,
  };
}

/** Whatever is no distance, or a mistake, does not count. */
function offsetOf(text: string | undefined, chosen: number): number {
  const pixels = text === undefined || text === '' ? Number.NaN : Number(text);
  return pixels >= LOOK_SIZES.offset.min && pixels <= LOOK_SIZES.offset.max ? pixels : chosen;
}
