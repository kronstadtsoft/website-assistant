import type { PublicSite } from '@website-assistant/core';
import type { ChatState } from './chat-store.ts';
import type { Conversation } from './conversation.ts';
import type { Language } from './language.ts';

/** What every part of the chat gets: what it shows, and what a visitor can do there. */
export interface View {
  site: PublicSite;
  language: Language;
  state: ChatState;
  conversation: Conversation;
}
