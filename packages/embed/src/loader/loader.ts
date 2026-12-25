// The script on somebody else's site. It shows a button, and loads the chat only when a visitor asks for it.
import type { LoaderConfig } from '@website-assistant/core';
import { createButton, ICONS } from './button.ts';
import { createChatWindow } from './chat-window.ts';
import { createHost } from './host.ts';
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
  const settings = settingsOf(CONFIG, script?.dataset ?? {}, document.documentElement.lang);
  const host = createHost(settings);
  const button = createButton('open', ICONS.chat, settings.words.open);
  button.ariaHasPopup = 'dialog';
  const chat = createChatWindow(settings, host, () => {
    button.hidden = false;
    button.focus();
  });
  button.addEventListener('click', () => {
    chat.open();
    // Only now. A window that opens when nothing has the focus takes the focus away from the chat when it closes.
    button.hidden = true;
  });
  host.root.append(button, chat.element);
  host.stayOnPage(() => {
    chat.reset();
    button.hidden = false;
  });
}

if (document.querySelector('body')) {
  start();
} else {
  addEventListener('DOMContentLoaded', start);
}
