// What a visitor takes along: the conversation as they see it, in a file that opens everywhere.
import type { PublicSite } from '@website-assistant/core';
import type { ChatTurn } from './chat-store.ts';
import { contactsFor, type Language, textOf } from './language.ts';
import type { View } from './view.ts';

const A_MOMENT = 60_000;

export function saveChat({ site, language, state, conversation }: View): void {
  const text = chatAsText(site, state.turns, language);
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${site.name}.txt`;
  link.click();
  // Safari reads the file only a moment after the press.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, A_MOMENT);
  conversation.goBack();
}

export function chatAsText(
  site: Pick<PublicSite, 'name' | 'contacts'>,
  turns: ChatTurn[],
  language: Language,
): string {
  const { locale, words } = language;
  const now = new Date().toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' });
  const parts = turns.map((turn) => {
    const sources = turn.answer?.sources ?? [];
    const contacts = contactsFor(turn, site);
    return [
      `${words.you}: ${turn.question}`,
      `${words.assistant}: ${textOf(turn, language)}`,
      ...under(
        words.source(sources.length),
        sources.map(({ title, url }) => (url === null ? title : `${title}: ${url}`)),
      ),
      ...under(
        words.contact,
        // On paper, "tel:" and "mailto:" say nothing.
        contacts.map(({ label, href }) => `${label}: ${href.replace(/^(?:tel|mailto):/u, '')}`),
      ),
    ].join('\n');
  });
  return `${[`${site.name}\n${words.saved(now)}`, ...parts].join('\n\n')}\n`;
}

function under(name: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : [`${name}:`, ...lines];
}
