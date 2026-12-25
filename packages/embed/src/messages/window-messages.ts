// The few words of the button and its window. The script for the site has only these.
import type { Locale } from '@website-assistant/core';
import { enWindow } from './en.ts';
import { roWindow } from './ro.ts';

export type WindowMessages = typeof roWindow;
export const WINDOW_MESSAGES: Record<Locale, WindowMessages> = { ro: roWindow, en: enWindow };
