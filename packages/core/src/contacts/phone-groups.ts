// The groups of digits in a text, and what each can be of a phone number. A date, a time or a postal code is no part of one.
import type { Piece } from './pieces.ts';

/** With so many digits, most numbers are whole. */
export const WHOLE = 10;
const LONGEST_COUNTRY = 3;
/** So many has no day, and no floor or room. */
export const HALF = 6;
/** Those that are also the 00 and a country, such as 0044. */
const LONG_ZEROS = 4;

/** Chinese, Japanese and Korean have no space between a word and a number. */
const NO_SPACES = String.raw`[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]`;
/** A letter that belongs to the digits beside it, as in "AB123". */
export const LETTER = String.raw`(?!${NO_SPACES})\p{L}`;

const YEAR = String.raw`(?:19|20)\d{2}`;
const MONTH = String.raw`(?:0?[1-9]|1[0-2])`;
const DAY = String.raw`(?:0?[1-9]|[12]\d|3[01])`;
const SHORT_DATE = String.raw`(?<!\d[ ./-]{1,3})${DAY}[./]${MONTH}[./]\d{2}`;
const DATE = String.raw`${YEAR}-${MONTH}-${DAY}|${DAY}[./-]${MONTH}[./-]${YEAR}|${SHORT_DATE}`;
/** Behind the place in a list, as in "1.01 23 45 67 89" and "1.06 1234 5678", these are no minutes. */
const LISTED = String.raw`0[1-9](?:(?: \d{2}){4}| \d{3,4} \d{4})(?!\d)`;
const TIME = String.raw`(?<!\d[.:])(?!\d{1,2}[.:]${LISTED})(?:[01]?\d|2[0-4])[.:][0-5]\d`;
const UNIT = String.raw`(?:de |DE )?(?:[Oo]re|ORE|[Zz]ile|ZILE)|[Hh]ours|HOURS|[Dd]ays|DAYS`;
/** How long something is open: 24h, 24 de ore, 7 days. In "123456-12 Hours: 9-17" the hours only follow. */
const SPAN = String.raw`(?<!\d-)(?:[1-9]|1\d|2[0-4]|3[016]|48|72)(?= ?(?:[Hh](?:\d{2})?|${UNIT})(?![\p{L}:]| of ))`;
/** None of them goes on with more digits. */
const OTHER = String.raw`(?:${DATE}|${TIME}(?: ?[/-] ?${TIME}){0,9}|24/(?:7|24)|${SPAN})(?![./-]?\d)`;

/** From when to when. */
export const HOUR = String.raw`(?:[01]?\d|2[0-4])(?:[.:][0-5]\d)?`;
/** These can also be a part of a number that has begun: "0268 41 12.34", "01 23 45 67 89 Hours: 9-17". */
const LIKE_GROUPS = /^\d{2}(?:[./]\d{2}){0,2}$/u;
/** The first group of a phone number is shorter, and so are those behind it. */
const POSTAL_CODE = /^\d{5,6}$/u;

/** Each digit apart, as in 0 7 2 2 1 2 3 4 5 6. But 0 1 2 3 begins a scale. */
const ONE_BY_ONE = String.raw`0(?=(?<same>[ ._|,-])[1-9](?:\k<same>\d){7,14}(?!\d))(?!\D1\D2\D3)`;
/** A number begins with its country, whatever stands before the plus. */
const COUNTRY = String.raw`\+ ?\d+`;
/** Or with the 0 before the area, or with the area in brackets. */
const FIRST = String.raw`${ONE_BY_ONE}|00 [1-9]\d{0,2}(?= \d)|0(?!00)\d+|(?<=\()\d{2,5}(?=\))`;
/** Three groups that no amount of money has, such as 415-555-0123. The 1 before them is their country. */
const THREE_GROUPS = String.raw`(?:1[ .-])?\d{3}(?=(?<gap>[ ./-])\d{3}\k<gap>\d{4}(?!\d))`;
/** Not in the middle of a word, of a price or of a time. But it can be the first in a list: "1.0722 123 456". */
const NOT_AFTER = String.raw`(?:(?<!${LETTER}|\d[.,:])|(?<=(?<![\d.,])\d{1,2}[.:])(?=0[1-9]\d{1,3}[ /-]?\d|${LISTED}|1\.\d{3}\.\d{3}\.\d{4}(?!\d)))`;
const GROUPS = new RegExp(
  String.raw`(?<other>${OTHER})|(?<first>${COUNTRY}|${NOT_AFTER}(?:${FIRST}|${THREE_GROUPS}))|\d+`,
  'gu',
);
const WITH_COUNTRY = /^(?:\+|00)/u;

/** Between two groups of one number. Two numbers can stand on two lines. */
const BETWEEN = /^(?:[^\S\r\n]|[./·•_|,-])?$/u;
/** Only the groups of a number that is not complete yet are so far apart. */
const FAR_BETWEEN = /^[^\S\r\n]{0,9}(?:\)[^\S\r\n]{0,9})?[(./·•-]?[^\S\r\n]{0,9}$/u;

/** Digits that are written together. */
export interface Group {
  text: string;
  start: number;
  end: number;
  digits: number;
  /** It can begin a number. */
  isFirst: boolean;
  /** A date, a time, or how long. */
  isOther: boolean;
}

/** What stands between two groups of a number without a sign. */
export const GAP = String.raw`(?:[^\S\r\n]{1,2}|[./·•_|-])`;
/** Two numbers can stand on both sides of one stroke. A year or a part of an address is shorter. */
export const ENOUGH = String.raw`(?<!\d)\d(?:${GAP}?\d){8,11}(?!\d)`;
/** As in India, 98765 43210, and in China, 138 1234 5678. But 65000-75500 are prices, and 90210 90211 90212 places. */
export const MOBILE = String.raw`(?<![6-9]\d{4} )[6-9]\d{4}[ -](?!\d{3}00)\d{5}(?! [6-9]\d{4}(?!\d))|1[3-9]\d(?:${GAP}\d{4}){2}`;
/** Of 8 digits, as in 030 12345 and 0800 12 34. */
export const SHORT_LOCAL = String.raw`(?:\(0[1-9]\d\) ?|0[1-9]\d[ /])(?:\d{5}|\d{2} \d{3})|0[1-9]\d{2} \d{2} \d{2}`;
/** Between the groups of one such number. In "900 123/0161 496 0123" another one begins behind it. */
const INNER = String.raw`(?:-|(?!/${ENOUGH})${GAP}(?!0(?:${GAP}?\d){8}))`;
/** Such as 612 345 678, 91 555 12 34 and 0034 612 345 678. */
const COMPLETE = String.raw`(?:(?:${MOBILE}|${SHORT_LOCAL}|1[ .-]?\([2-9]\d{2}\) ?\d{3}[ .-]?\d{4}|[1-9](?:\d{8,9}|\d{2}(?:${INNER})?\d{3}(?:${INNER})?\d{3,4}|\d{2}(?:${INNER}\d{2}){3}|\d${INNER}\d{3}(?:${INNER}\d{2}){2}))(?!${LETTER}|\p{N}|[.,:-]+\d|/(?!${ENOUGH})[1-9]| ?- ?\d)|00(?!1\d\d(?!\d))(?= ?\d{1,3}(?!\d)|\d{8}) ?[1-9](?:${GAP}?\(?\d\)?){8,13}(?!\d))`;
const BESIDE = String.raw`[^\S\r\n]{0,2}(?:[/|,·•-][^\S\r\n]{0,2})?`;
/**
 * In "08001 91 555 12 34", "9-17 / 91 555 12 34" and "1. 612 345 678" the number begins behind the postal code, the
 * opening hours or the place in a list.
 */
const BEFORE_COMPLETE = new RegExp(
  String.raw`(?<![\p{L}\p{N}+.,:/-]|\d )(?:(?<!\()(?:(?!00)\d{5,6}(?=[\s,])|\d{1,2}[.):](?!\d{3}\.\d{3}\.\d{4}|[0-5]\d(?!\d)))|${HOUR} ?- ?${HOUR}(?!\d)\)?)${BESIDE}(?=${COMPLETE})`,
  'gu',
);
/** The same with the sign before it, because (44) is a country. The postal codes of Rome begin like one: 00118. */
const BEFORE_NUMBER = new RegExp(
  String.raw`^\D?(?:(?!00)\d{5,6}|00\d{3}(?=\D{1,3}[0+])|${HOUR} ?- ?${HOUR}|(?<!\()\d{1,2}[.)])(?!\d)`,
  'u',
);

/** What belongs to no number, although digits follow. */
export function beforeNumbersIn(text: string): Piece[] {
  return Array.from(text.matchAll(BEFORE_COMPLETE), ({ 0: written, index }) => ({
    start: index,
    end: index + written.length,
  }));
}

/** The group that stands behind a postal code, opening hours or the place in a list, when this one begins them. */
export function behindOther(text: string, { start }: Group, others: Group[]): Group | undefined {
  const from = Math.max(0, start - 1);
  const written = BEFORE_NUMBER.exec(text.slice(from))?.[0];
  if (written === undefined) {
    return undefined;
  }
  const end = from + written.length;
  const behind = others.slice(0, 2).find((group) => group.start >= end);
  const between = text.slice(end, behind?.start);
  // In 01234-0567-89012 all belongs together.
  return isNear(between) && between !== '-' ? behind : undefined;
}

/** Dates and times that can be no part of a number. */
export function othersIn(text: string): Piece[] {
  return groupsIn(text).filter((group) => group.isOther && !isLikeGroups(group));
}

/** Whether there are only dates and times, such as "07.30 08.30 09.30". */
export function isOnlyOthers(text: string): boolean {
  return groupsIn(text).every(({ isOther }) => isOther);
}

export function groupsIn(text: string): Group[] {
  const groups: Group[] = [];
  let digits = 0;
  let end = 0;
  for (const match of text.matchAll(GROUPS)) {
    const group = groupOf(text, match);
    const before = isJoined(text.slice(end, group.start)) ? digits : 0;
    groups.push({ ...group, isFirst: group.isFirst && !isInside(group, before) });
    digits = goesOnBehind(group, before) ? before + dialledIn(group) : 0;
    ({ end } = group);
  }
  return groups;
}

/** The zeros of 021 312 40 00 and of 020 7946 0011 come before no country. But in "Et. 2, 0044 20" they do. */
function isInside({ text }: Group, before: number): boolean {
  const least = text.length === LONG_ZEROS ? HALF : 1;
  return /^00 ?\d{0,4}$/u.test(text) && before >= least && before < WHOLE;
}

/** Only a number that has begun goes on, and not behind 17:30 or 24/7. */
function goesOnBehind(group: Group, before: number): boolean {
  return group.isOther ? before > 0 && isLikeGroups(group) : before > 0 || group.isFirst;
}

function groupOf(text: string, match: RegExpExecArray): Group {
  const [group] = match;
  const { index: start, groups: { other, first } = {} } = match;
  const end = start + group.length;
  // As in +44 (0)20 7946 0958. Whoever dials the country leaves this one out.
  const isLeftOut = text.slice(Math.max(0, start - 1), end + 1) === '(0)';
  return {
    text: group,
    start,
    end,
    digits: isLeftOut ? 0 : group.replaceAll(/\D/gu, '').length,
    isFirst: first !== undefined,
    isOther: other !== undefined,
  };
}

/** Whether nothing stands between two groups but one sign or space. */
export function isJoined(between: string): boolean {
  return BETWEEN.test(between);
}

/** The same, or a little more, as between the groups of a number that is not complete. */
export function isNear(between: string): boolean {
  return BETWEEN.test(between) || FAR_BETWEEN.test(between);
}

/** Whether a time or a date can also be some groups of a number. */
export function isLikeGroups({ text }: Group): boolean {
  return LIKE_GROUPS.test(text);
}

export function isWithCountry({ text }: Group): boolean {
  return WITH_COUNTRY.test(text);
}

/** Whether it can be a postal code. */
export function isPostal({ text }: Group): boolean {
  return POSTAL_CODE.test(text);
}

/** Nothing but the number of a country. */
export function isCountry(group: Group): boolean {
  return isWithCountry(group) && dialledIn(group) <= LONGEST_COUNTRY;
}

/** The 00 only says that a country follows. */
export function dialledIn({ text, digits }: Group): number {
  return text.startsWith('00') ? digits - '00'.length : digits;
}
