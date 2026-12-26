// The script on somebody else's site. It shows a button, and loads the chat only when a visitor asks for it.
import type { LoaderConfig } from '@website-assistant/core';
import { createAssistant } from './assistant.ts';
import { settingsOf } from './settings.ts';

declare const CONFIG: LoaderConfig;

/** On the window of the page, because the script can be on it twice. */
const MARK = '__websiteAssistant';
/** Only known while the script runs for the first time. */
const script = document.currentScript;

function start(): void {
  if (MARK in globalThis) {
    return;
  }
  Object.assign(globalThis, { [MARK]: true });
  createAssistant(settingsOf(CONFIG, script?.dataset ?? {}, document.documentElement.lang));
}

if (document.querySelector('body')) {
  start();
} else {
  addEventListener('DOMContentLoaded', start);
}
