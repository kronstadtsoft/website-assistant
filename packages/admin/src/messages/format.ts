// Dates, money and times, as the language of the panel writes them.
import { NANO_PER_USD } from '@website-assistant/core/values';
import { words } from './messages.ts';

const SECOND = 1000;
const ONE_CENT = 0.01;
const DIGITS = { small: 5, usual: 2 };

// Making one of these takes much longer than using it, and a table uses them on every line.
const days = new Intl.DateTimeFormat(words.dates, { dateStyle: 'medium', timeStyle: 'short' });
const hours = new Intl.DateTimeFormat(words.dates, { timeStyle: 'short' });
// Written without an hour, so they are read as UTC.
const daysOfMonth = new Intl.DateTimeFormat(words.dates, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const months = new Intl.DateTimeFormat(words.dates, {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const seconds = new Intl.NumberFormat(words.dates, { maximumFractionDigits: 1 });
const amounts = new Intl.NumberFormat(words.dates);
const usualMoney = dollars(DIGITS.usual);
const smallMoney = dollars(DIGITS.small);

function dollars(maximumFractionDigits: number): Intl.NumberFormat {
  return new Intl.NumberFormat(words.dates, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits,
  });
}

export function day(at: number): string {
  return days.format(at);
}

/** For something that ends today. */
export function hour(at: number): string {
  return hours.format(at);
}

/** Any whole number. */
export function count(amount: number): string {
  return amounts.format(amount);
}

/** A day such as 2026-01-31, without its year. It never breaks into two lines. */
export function nameOfDay(date: string): string {
  return daysOfMonth.format(Date.parse(date)).replaceAll(' ', '\u{A0}');
}
/** A month such as 2026-01. */
export function nameOfMonth(month: string): string {
  return months.format(Date.parse(month));
}

export function money(usd: number): string {
  return (usd > 0 && usd < ONE_CENT ? smallMoney : usualMoney).format(usd);
}

export function moneyOfNano(nanoUsd: number): string {
  return money(nanoUsd / NANO_PER_USD);
}

export function time(ms: number): string {
  return ms < SECOND ? `${Math.round(ms)} ms` : `${seconds.format(ms / SECOND)} s`;
}
