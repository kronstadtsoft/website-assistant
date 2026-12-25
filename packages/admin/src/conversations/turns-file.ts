// The questions of visitors as a table, for whoever takes them along.
import type { ListedTurn } from '@website-assistant/core';
import { words } from '../messages/messages.ts';
import { spreadsheet } from './spreadsheet.ts';

const { conversations } = words;

/** `address` is where somebody reads a conversation in the panel. */
export function turnsFile(turns: ListedTurn[], address: (conversation: string) => string): Blob {
  return spreadsheet(
    words.general.conversations,
    [
      { name: conversations.when, width: 18, cell: ({ startedAt }) => new Date(startedAt) },
      { name: conversations.question, width: 50, cell: ({ question }) => question },
      { name: conversations.answer, width: 70, cell: ({ answer }) => answer ?? '' },
      { name: conversations.outcome, width: 20, cell: ({ outcome }) => resultOf(outcome) },
      { name: conversations.opinion, width: 14, cell: ({ helpful }) => opinionOf(helpful) },
      {
        name: conversations.language,
        width: 12,
        cell: ({ locale }) => conversations.languages[locale],
      },
      { name: conversations.one, width: 40, cell: ({ conversation }) => address(conversation) },
    ],
    turns,
  );
}

/** Whoever finds the file later sees that it does not have all of them. */
export function nameOfFile(site: string, isPart: boolean): string {
  const today = new Date().toLocaleDateString('sv');
  return `${site} ${today}${isPart ? ` (${conversations.part})` : ''}.xlsx`;
}

function resultOf(outcome: ListedTurn['outcome']): string {
  return outcome === null ? conversations.running : conversations.outcomes[outcome];
}

function opinionOf(helpful: boolean | null): string {
  if (helpful === null) {
    return '';
  }
  return helpful ? conversations.helpful : conversations.unhelpful;
}
