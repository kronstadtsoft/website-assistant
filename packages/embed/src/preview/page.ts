// A page like that of a website, with the real button and window on it.
import { loaderConfig } from '@website-assistant/core/public-site';
import { type Assistant, createAssistant } from '../loader/assistant.ts';
import { type Settings, settingsOf } from '../loader/settings.ts';
import { hearPreview, type Preview, tellPreview } from './channel.ts';

const chat = tellPreview();
const ownButton = document.querySelector<HTMLElement>('[data-assistant-open]');
let assistant: Assistant | null = null;
let isOpen = false;
/** What it was made of. Everything else can change while it stays. */
let made = '';

function show(preview: Preview): void {
  const { isDark } = preview;
  const settings = settingsOf(...configFor(preview));
  const { theme, name, words, look } = settings;
  const parts = JSON.stringify([
    isDark,
    theme,
    name,
    words.open,
    look.shape,
    look.icon,
    look.picture,
  ]);
  chat.tell(preview);
  if (assistant && parts === made) {
    assistant.dress(settings);
  } else {
    assistant?.leave();
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    showOwnButton(settings);
    assistant = createAssistant(settings);
    made = parts;
    isOpen = false;
  }
  if (isOpen !== preview.isOpen) {
    ({ isOpen } = preview);
    keepFocus(isOpen ? assistant.show : assistant.hide);
  }
}

function configFor({ settings, files }: Preview): Parameters<typeof settingsOf> {
  const { origin } = location;
  const config = loaderConfig({ id: 'preview', settings }, { origin, files: `${origin}${files}` });
  return [config, {}, config.locale];
}

/** Where the site has a button of its own, this page has one too. */
function showOwnButton({ look, words }: Settings): void {
  if (ownButton) {
    ownButton.hidden = look.shape !== 'none';
    ownButton.textContent = words.open;
  }
}

/** Whoever works in the panel goes on there, whatever opens or closes here. */
function keepFocus(change: () => void): void {
  const focused = globalThis.parent.document.querySelector<HTMLElement>(':focus');
  change();
  focused?.focus({ preventScroll: true });
}

hearPreview(show);
