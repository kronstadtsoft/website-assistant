// What keeps an assistant from answering visitors well. Each has one place in the panel where it can be put right.
import type { MonthOfUse, SiteState, TextState, WebsiteState } from '@website-assistant/core';
import { capsInTheWay } from '@website-assistant/core/caps';
import { type KeyProblem, keyProblems } from '../ai/ai-data.ts';
import { shownOf } from '../texts/draft-values.ts';

export type ToDo =
  | KeyProblem
  | { kind: 'no such model'; model: string }
  /** In dollars. */
  | { kind: 'month cap' | 'day cap'; amount: number }
  /** No website is read, and nobody wrote anything. */
  | { kind: 'nothing' }
  | { kind: 'no texts' }
  | { kind: 'website away' }
  | { kind: 'no contacts' }
  | { kind: 'no address' }
  /** Nobody has asked anything yet, so the code may not be on the site. */
  | { kind: 'no questions' };

type Read = Pick<WebsiteState, 'settings' | 'readAt' | 'failingSince' | 'isUsed'>;

export function toDoFor(
  { settings }: Pick<SiteState, 'settings'>,
  {
    ai,
    texts,
    use,
    website,
  }: {
    ai: Parameters<typeof keyProblems>[0];
    texts: Pick<TextState, 'published' | 'startsAt' | 'endsAt'>[];
    use: Pick<MonthOfUse, 'isVisited' | 'refusedAt'>;
    website: Read;
  },
  now: number,
): ToDo[] {
  const chosen = [...new Set([settings.models.writer, settings.models.judge])];
  const known = new Set(ai.models.map(({ id }) => id));
  const all: (ToDo | false)[] = [
    ...chosen.map((model): ToDo | false => !known.has(model) && { kind: 'no such model', model }),
    ...keyProblems(ai, chosen),
    ...capsInTheWay(use.refusedAt, settings.caps).map(
      ({ period, usd }): ToDo => ({ kind: `${period} cap`, amount: usd }),
    ),
    !texts.some((text) => shownOf(text, now) === 'live') && withoutTexts(website),
    website.failingSince !== null && { kind: 'website away' },
    settings.contacts.length === 0 && { kind: 'no contacts' },
    settings.origins.length === 0 && { kind: 'no address' },
    settings.origins.length > 0 && !use.isVisited && { kind: 'no questions' },
  ];
  return all.filter((one) => one !== false);
}

/** Then the assistant answers from the pages of the website, or it soon will. */
function withoutTexts({ settings, readAt, failingSince, isUsed }: Read): ToDo | false {
  if (settings === null) {
    return { kind: 'nothing' };
  }
  const isFirstReading = readAt === null && failingSince === null;
  return !isUsed && !isFirstReading && { kind: 'no texts' };
}
