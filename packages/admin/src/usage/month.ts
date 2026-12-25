// What a month of use says, by day. The days are those of the server, so in UTC.
import type { DayOfUse } from '@website-assistant/core';

const DIGITS = 2;
const HALF_OF_TEN = 5;

/** One day of the calendar, or a whole month of them. */
export interface Count {
  conversations: number;
  questions: number;
  /** The visitor got the contacts in place of an answer. */
  unanswered: number;
  failed: number;
  nanoUsd: number;
}
export interface Day extends Count {
  day: string;
}

/** Every day of the month, also those on which nothing happened. */
export function daysOf(month: string, used: DayOfUse[]): Day[] {
  return Array.from({ length: lengthOf(month) }, (_, index) => {
    const day = `${month}-${twoDigits(index + 1)}`;
    return { day, ...countOf(used.filter((one) => one.day === day)) };
  });
}

/** Of all these days together. */
export function countOf(used: DayOfUse[]): Count {
  const count = { conversations: 0, questions: 0, unanswered: 0, failed: 0, nanoUsd: 0 };
  for (const { conversations, answers, nanoUsd } of used) {
    count.conversations += conversations;
    count.unanswered += answers.fallback ?? 0;
    count.failed += answers.failed ?? 0;
    count.nanoUsd += nanoUsd;
    for (const answered of Object.values(answers)) {
      count.questions += answered;
    }
  }
  return count;
}

/** The month that is so many months later, or earlier. */
export function monthAfter(month: string, step: 1 | -1): string {
  const date = new Date(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + step);
  return monthIn(date.toISOString());
}

/** The month of a day such as 2026-01-31. */
export function monthIn(day: string): string {
  return day.slice(0, 'yyyy-mm'.length);
}

/** The smallest of 1, 2, 5, 10, 20, 50 and so on that is not below this. */
export function roundAbove(most: number): number {
  let power = 1;
  while (power * 10 < most) {
    power *= 10;
  }
  return [1, 2, HALF_OF_TEN, 10].map((step) => step * power).find((step) => step >= most) ?? most;
}

function lengthOf(month: string): number {
  const date = new Date(`${month}-01`);
  // The day before the first one of the next month.
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.getUTCDate();
}
function twoDigits(number: number): string {
  return String(number).padStart(DIGITS, '0');
}
