// What somebody looks for in the conversations. It is in the address, so that a search can be sent to a colleague.
import type { Locale, Outcome } from '@website-assistant/core';
import { LOCALES, OUTCOMES } from '@website-assistant/core/values';

const DATE = /^\d{4}-\d{2}-(?<day>\d{2})$/u;

/** Answers that the model wrote and a check kept from the visitor, next to the outcomes that visitors see. */
export const RESULTS = [...OUTCOMES, 'stopped'] as const;
type Result = Outcome | 'stopped';

export interface Filter {
  result?: Result | undefined;
  locale?: Locale | undefined;
  text?: string | undefined;
  /** Such as 2027-01-31. Both days are part of the search. */
  from?: string | undefined;
  until?: string | undefined;
}

/** An address can be written by hand, so only what makes sense is taken from it. */
export function filterIn(search: Record<string, unknown>): Filter {
  const { result, locale, text, from, until } = search;
  return {
    result: RESULTS.find((one) => one === result),
    locale: LOCALES.find((one) => one === locale),
    text: typeof text === 'string' && text !== '' ? text : undefined,
    from: dayIn(from),
    until: dayIn(until),
  };
}

function dayIn(value: unknown): string | undefined {
  return typeof value === 'string' && isDay(value) ? value : undefined;
}

/**
 * Whether there is such a day, and the server can count to it. The browser reads 31 February as a day in March, and
 * gives the year 2 while somebody is typing 2027.
 */
function isDay(value: string): boolean {
  const day = DATE.exec(value)?.groups?.['day'];
  const start = startOfDay(value);
  return start >= 0 && new Date(start).getDate() === Number(day);
}

/** What is allowed in a field for a day. */
export function isDayOrNone(typed: string): boolean {
  return typed === '' || isDay(typed);
}

/** When this day begins on this computer, or the one that comes so many days after it. */
export function startOfDay(day: string, daysAfter = 0): number {
  const start = new Date(`${day}T00:00`);
  start.setDate(start.getDate() + daysAfter);
  return start.getTime();
}
