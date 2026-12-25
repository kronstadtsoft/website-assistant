// Phone numbers as people write them: "0722 123 456", "+40 (722) 123-456", "0268/410.440", "(415) 555-0123". Some stand
// there without the + or the 0 that others begin with. Of 8 digits, as in Denmark, those look like any other number.
// Nobody writes down where a number ends: in "0722 123 456 9-17" it is before the hours, and in "021 312 14-20" behind
// them. So there is one likely way to read it, and there are all others that are possible.
import { must } from '../shared/must.ts';
import type { Contact } from './contact.ts';
import {
  beforeNumbersIn,
  behindOther,
  dialledIn,
  ENOUGH,
  GAP,
  type Group,
  groupsIn,
  HALF,
  HOUR,
  isCountry,
  isJoined,
  isLikeGroups,
  isNear,
  isOnlyOthers,
  isPostal,
  isWithCountry,
  LETTER,
  MOBILE,
  othersIn,
  SHORT_LOCAL,
  WHOLE,
} from './phone-groups.ts';
import { without } from './pieces.ts';

/** So far before the area its country can begin. */
const LONG_BEFORE = ' 1 ('.length;
/** Shorter ones are mostly prices, years and order numbers. No number in the world is longer. */
const DIGITS = { min: 9, max: 15 };
/** Some countries have so few people that their numbers are short. */
const LEAST_WITH_COUNTRY = 8;
/** Each has a digit at least, and one of them does not count. */
const MOST_GROUPS = DIGITS.max + 1;

const HOURS = new RegExp(String.raw`^[\s(]+${HOUR} ?- ?${HOUR}(?![./-]?\d)`, 'u');
/** So many digits have the shortest areas, with the 0. A day or an hour has fewer. */
const AREA = 3;
/** A number up to one of its groups. */
interface Reached {
  end: number;
  digits: number;
  /** What stands before that group. Whoever writes a number mostly goes on in the same way. */
  gap: string | null;
  /** Whether what follows looks like something else. */
  mayEnd: boolean;
  /** Whether it has groups that look like opening hours. */
  isWithHours: boolean;
}

/** A group that begins a number, with all places where the number can end. */
interface Begun {
  first: Group;
  ends: Reached[];
}

/** In 2025550123, 612 345 678, 91 555 12 34, 98765 43210 and 138 1234 5678 only the digits say it. */
/** In 612 345 678/699 123 456 the stroke is between two numbers. */
const WITHIN = String.raw`(?:(?!(?<=${ENOUGH})/${ENOUGH})${GAP})?`;
const BARE = String.raw`(?:\d{1,3}${WITHIN})?\d{3}${WITHIN}\d{3}${WITHIN}\d{3,4}|(?:\d{3}${GAP}\d{2}|\d{2}${GAP}\d{3})(?:${GAP}\d{2}){2}|${MOBILE}`;
/** Opening hours can stand there without a sign in them: 0800-1700. */
const CLOCK = String.raw`(?:[01]\d|2[0-4])[0-5]\d`;
/** Of 7 or 8 digits, as in 555-0142 and 030 12345. Without that 0 it can also be a range, such as 199-1499. */
const SHORT = String.raw`(?!${CLOCK}-${CLOCK})0\d{3}${GAP}?\d{4}|${SHORT_LOCAL}|\d{3}${GAP}0\d{3}`;
const WITHOUT_SIGN = new RegExp(
  String.raw`(?<!${LETTER}|[\p{N}+])(?<!\d[.,:-])(?<!(?<=\d)(?<!${ENOUGH})/)(?:${BARE}|${SHORT})(?!${LETTER}|\p{N}|[.,:-]+\d|/(?!${ENOUGH})\d)`,
  'gu',
);
const SECOND = new RegExp(String.raw`^ ?/ ?(?=\d{3})${ENOUGH}`, 'u');
/** No number is written with more characters. */
const LONGEST = 40;
/** What is longer is the number of a product or a book. */
const MOST_BARE = 12;
/** As in 250.000.000 or 150.000-199.900. */
const AMOUNT = /^\d{1,3}(?:(?:[ .]\d{3})*[ .]000|(?:[ .]\d{3})+-\d{1,3}(?:[ .]\d{3})+)$/u;

/** What still belongs to the last time in "07.30 08.30 09.30". */
const MINUTES = /^(?:[.:]\d{2})?/u;
/** Digits that begin as a number does, and are enough for one. In "1.0722 123 456" it is the first in a list. */
const REST = new RegExp(
  String.raw`(?<!${LETTER}|\p{N})(?:(?:\+ ?|00 ?)[1-9](?:${GAP}?\(?\d\)?){7,13}|(?:(?<!\d[.,:])|(?<=(?<![\d.,])\d{1,2}\.)(?=0\d{2}))0[1-9](?:${GAP}?\d){7,9})(?!\d)`,
  'gu',
);

/** Each number once, as it is most likely meant. */
export function phonesIn(text: string): Contact<'phone'>[] {
  const left = without(text, beforeNumbersIn(text));
  return withRest(left, clearPhonesIn(left, begunIn(left)));
}

/** Every way to read the numbers, so many of these have places in common. */
export function phoneReadingsIn(text: string): Contact<'phone'>[] {
  const left = without(text, beforeNumbersIn(text));
  const begun = begunIn(left);
  const readings = begun.flatMap(({ first, ends }) =>
    ends.map(({ end }) => phoneFrom(left, first, end)),
  );
  return [...readings, ...withRest(left, clearPhonesIn(left, begun))];
}

/** Also those that do not begin clearly. At last, whatever stands around a number and has hidden it before. */
function withRest(text: string, clear: Contact<'phone'>[]): Contact<'phone'>[] {
  const known = [...clear, ...barePhonesIn(without(text, clear))];
  const left = without(text, known);
  const rest = Array.from(without(left, othersIn(left)).matchAll(REST), ({ 0: written, index }) =>
    phoneAt(text, index, index + written.length),
  ).filter(
    ({ start, end }) =>
      !isOnlyOthers(text.slice(start, end) + must(MINUTES.exec(text.slice(end)))[0]),
  );
  return [...known, ...rest];
}

/** Those that begin like a phone number. */
function clearPhonesIn(text: string, begun: Begun[]): Contact<'phone'>[] {
  const phones: Contact<'phone'>[] = [];
  for (const { first, ends } of begun) {
    if (first.start >= (phones.at(-1)?.end ?? 0)) {
      const likely = ends.find(({ digits, mayEnd }) => mayEnd && digits >= wholeOf(first));
      const { end } = must(likely ?? ends.at(-1));
      phones.push(phoneFrom(text, first, end));
    }
  }
  return phones;
}

function barePhonesIn(text: string): Contact<'phone'>[] {
  return Array.from(text.matchAll(WITHOUT_SIGN), ({ 0: written, index }) =>
    phoneAt(text, index, index + written.length),
  ).filter(
    ({ value, start, end }) => value.length <= MOST_BARE && !AMOUNT.test(text.slice(start, end)),
  );
}

function phoneFrom(text: string, first: Group, end: number): Contact<'phone'> {
  return phoneAt(text, beginOf(text, first.start, end), end);
}

function phoneAt(text: string, start: number, end: number): Contact<'phone'> {
  return { kind: 'phone', value: dialled(text.slice(start, end)), start, end };
}

function begunIn(text: string): Begun[] {
  const groups = groupsIn(text);
  const begun = new Map<Group, Begun>();
  // From the last one back, because a number can end where another one begins.
  for (const [index, first] of [...groups.entries()].toReversed()) {
    const others = groups.slice(index + 1, index + MOST_GROUPS);
    const next = others.slice(0, 1).find(({ start }) => isNear(text.slice(first.end, start)));
    const around = { first, others, begun };
    const ends = first.isFirst && !isBeforeNumber(text, around) ? endsOf(text, around) : [];
    if (ends.length > 0) {
      begun.set(first, { first, ends });
    }
    // In +40 0722 123 456 the second group begins no other number.
    if (ends.length > 0 && next && isCountry(first)) {
      begun.delete(next);
    }
  }
  return [...begun.values()].toReversed();
}

/** What stands around the first group of a number. */
interface Around {
  first: Group;
  others: Group[];
  /** The numbers that begin behind it. */
  begun: ReadonlyMap<Group, Begun>;
}

/** Whether the first group only stands before a number, as in 010101 0268 411 234. */
function isBeforeNumber(text: string, { first, others, begun }: Around): boolean {
  const behind = behindOther(text, first, others);
  const ends = behind ? (begun.get(behind)?.ends ?? []) : [];
  // But 07911 012345 9-17 is one number with hours.
  return ends.some(({ isWithHours }) => !isWithHours);
}

/** Where the number can end that begins with the first group. Nowhere when it is none. */
function endsOf(text: string, around: Around): Reached[] {
  const least = leastOf(around.first);
  const phones = reachedFrom(text, around).filter(({ digits }) => digits >= least);
  const likely = phones.filter(({ mayEnd }) => mayEnd);
  const isAcross = around.others.some(
    (group) => around.begun.has(group) && group.start < (phones.at(-1)?.end ?? 0),
  );
  // More digits than any number has: then it can end at each group, or it is none and another one begins in it.
  return likely.length > 0 || isAcross ? likely : phones;
}

/** With so many digits it is most likely complete. */
function wholeOf(first: Group): number {
  return isWithCountry(first) ? WHOLE : DIGITS.min;
}

function leastOf(first: Group): number {
  return isWithCountry(first) ? LEAST_WITH_COUNTRY : DIGITS.min;
}

function reachedFrom(text: string, { first, others, begun }: Around): Reached[] {
  let last: Reached = {
    end: first.end,
    digits: dialledIn(first),
    gap: null,
    mayEnd: true,
    isWithHours: false,
  };
  const all = [last];
  for (const group of others) {
    const isBeforeHours = HOURS.test(text.slice(last.end));
    const isWhole = isBeforeHours && last.digits >= WHOLE;
    const isMore = !isWhole && goesOn(text, { first, last, group });
    last.mayEnd = !isMore || isBeforeHours || begun.has(group) || isLikeOther(group, last.digits);
    if (!isMore) {
      break;
    }
    last = {
      end: group.end,
      digits: last.digits + group.digits,
      gap: text.slice(last.end, group.start),
      mayEnd: true,
      isWithHours: last.isWithHours || isBeforeHours,
    };
    all.push(last);
  }
  return all.filter(({ digits }) => digits <= DIGITS.max);
}

/** A group, and the number that it follows. */
interface Following {
  first: Group;
  last: Reached;
  group: Group;
}

/** Whether this group can belong to the same number. */
function goesOn(text: string, following: Following): boolean {
  const { first, last, group } = following;
  const { end, digits, gap } = last;
  const between = text.slice(end, group.start);
  const isBeside = digits >= DIGITS.min ? isJoined(between) || between === gap : isNear(between);
  const isPart = !group.isOther || (isClear(first, digits) && isMissing(first, digits, group));
  const isSecond = digits >= wholeOf(first) && isSecondAt(text, end, group);
  return isBeside && isPart && !isSecond && !isOwn(between, following);
}

/** Whether another whole number follows a complete one, as in 0161 496 0123/699 123 456. */
function isSecondAt(text: string, end: number, { start, digits }: Group): boolean {
  return digits >= DIGITS.min || SECOND.test(text.slice(end, start + LONGEST));
}

/** Whether the group is a number of its own. */
function isOwn(between: string, { first, group }: Following): boolean {
  // As in 01,02,03,04,05.
  const isListed = between === ',' && first.digits > 1 && group.digits < AREA;
  return isListed || group.text.startsWith('+');
}

/** Whether it looks like something else behind a number of so many digits. */
function isLikeOther(group: Group, digits: number): boolean {
  return group.isOther || (digits >= DIGITS.min && isPostal(group));
}

/** Whether what looks like a time, a date or "24 hours" can be a part of the number. Two digits only when it needs them. */
function isMissing(first: Group, digits: number, group: Group): boolean {
  return isLikeGroups(group) && (group.digits > 2 || digits < wholeOf(first));
}

/** Whether it can be nothing but a phone number any more. */
function isClear(first: Group, digits: number): boolean {
  return isWithCountry(first) || first.digits >= AREA || digits >= HALF;
}

/** The bracket before the area belongs to the number too, and so does the country in 1 (415) 555-0123. */
function beginOf(text: string, start: number, end: number): number {
  const isInBrackets = text[start - 1] === '(' && /^[^(]*\)/u.test(text.slice(start, end));
  if (!isInBrackets) {
    return start;
  }
  const country = /^[2-9]\d{2}\)/u.test(text.slice(start, end))
    ? /(?<![\p{L}\p{N}])1[ .-]?\($/u.exec(text.slice(Math.max(0, start - LONG_BEFORE), start))
    : null;
  return start - (country?.[0].length ?? 1);
}

/** People there write their 1 without a plus. */
const NORTH_AMERICA = /^1[ .-]/u;

/** Such as 0722123456 or +40722123456. */
function dialled(phone: string): string {
  const digits = phone.replace('(0)', '').replaceAll(/\D/gu, '');
  if (digits.startsWith('00')) {
    return `+${digits.slice('00'.length)}`;
  }
  return phone.includes('+') || NORTH_AMERICA.test(phone) ? `+${digits}` : digits;
}
