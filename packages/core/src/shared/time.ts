import { z } from 'zod';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** The last millisecond of the year 9999. A calendar cannot show every number. */
const LAST_MOMENT = 253_402_300_799_999;
/** A point in time that a person chose, in milliseconds since 1970. */
export const Moment = z.number().int().min(0).max(LAST_MOMENT);

export interface Clock {
  now: () => number;
}
export const systemClock: Clock = { now: () => Date.now() };

const DAY_LETTERS = 'yyyy-mm-dd'.length;

/** The day in UTC, such as 2026-01-31, so that the order of the names is the order of time. */
export function dayOf(now: number): string {
  return new Date(now).toISOString().slice(0, DAY_LETTERS);
}

/** The month of this day, such as 2026-01. */
export function monthIn(day: string): string {
  return day.slice(0, 'yyyy-mm'.length);
}

/** The first and the last day of the month of this day. No month has a day after its 31st. */
export function monthOf(day: string): { first: string; last: string } {
  const month = monthIn(day);
  return { first: `${month}-01`, last: `${month}-31` };
}
