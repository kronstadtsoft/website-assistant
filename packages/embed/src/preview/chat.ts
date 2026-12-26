// The real chat with a conversation that nobody had, to show a look.
import type { PublicSite } from '@website-assistant/core';
import { chatRules, fontCss } from '@website-assistant/core/look/css';
import { must } from '@website-assistant/core/must';
import { publicSite } from '@website-assistant/core/public-site';
import { startChat } from '../chat/start-chat.tsx';
import { hearPreview, type Preview } from './channel.ts';
import { sampleRequests, sampleStorage } from './samples.ts';

const ID = 'preview';
const look = new CSSStyleSheet();
const font = new CSSStyleSheet();
let fontNow = '';
/** What the chat shows. Colours and sizes are only in the style sheet. */
let shown: { site: PublicSite; isNew: boolean } | null = null;
let start: (() => void) | null = null;

function show({ settings, files, isNew }: Preview): void {
  look.replaceSync(chatRules(settings.look));
  const nextFont = fontCss(settings.look, files);
  // A new rule loads the font again, and the words would jump with every step of a slider.
  if (nextFont !== fontNow) {
    fontNow = nextFont;
    font.replaceSync(nextFont);
  }
  const next = { site: publicSite({ id: ID, settings }, files), isNew };
  if (JSON.stringify(next) === JSON.stringify(shown)) {
    return;
  }
  shown = next;
  if (start) {
    start();
  } else {
    const requests = sampleRequests(() => must(shown));
    start = startChat({ id: ID, requests, storage: sampleStorage(ID) });
  }
}

document.adoptedStyleSheets = [font, look];
hearPreview(show);
