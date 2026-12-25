// What the visitor reads and hears, in the language they chose.
import type { Locale, PublicSite, TurnView } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import type { Problem } from '../connection/problem.ts';
import { MESSAGES, type Messages } from '../messages/messages.ts';
import type { ChatTurn } from './chat-store.ts';

/** Where the browser keeps the choice of the visitor. It is the same for every site. */
export const LANGUAGE_KEY = 'lang';

export interface Language {
  locale: Locale;
  /** The words of the chat itself. */
  words: Messages;
  /** What the owner of the site wrote. */
  texts: NonNullable<PublicSite['texts'][Locale]>;
}

export function languageOf(site: PublicSite, locale: Locale): Language {
  const texts = site.texts[locale] ?? must(site.texts[site.locale]);
  return { locale, words: MESSAGES[locale], texts };
}

/** What stands under a question, as one text. Only an answer from the sources has its own words. */
export function textOf({ answer, problem }: ChatTurn, { words, texts }: Language): string {
  if (!answer) {
    return problem === null ? words.waiting : explain(problem, words);
  }
  if (answer.outcome === 'small_talk') {
    return words.hello;
  }
  return isAnswered(answer) ? answer.text : texts.fallback;
}

/** Whom the visitor can ask instead, where the assistant did not answer. */
export function contactsFor(
  { answer, problem }: ChatTurn,
  { contacts }: Pick<PublicSite, 'contacts'>,
): PublicSite['contacts'] {
  const isHelped = answer
    ? answer.outcome === 'small_talk' || isAnswered(answer)
    : problem === null || problem === 'cancelled';
  return isHelped ? [] : contacts;
}

/** An answer from the sources, in its own words. */
export function isAnswered(answer: TurnView): answer is TurnView & { text: string } {
  return answer.outcome === 'answered' && answer.text !== null;
}

export function explain(problem: Problem, words: Messages): string {
  switch (problem) {
    case 'too many': {
      return words.tooMany;
    }
    case 'closed': {
      return words.missing;
    }
    case 'deleted':
    case 'offline':
    case 'cancelled': {
      return words[problem];
    }
    case 'empty':
    case 'too long':
    case 'busy':
    case 'unavailable': {
      return words.unavailable;
    }
  }
}
