// What the editor works out without a page: states, dates, and which field is wrong.
import type { Draft, TextState } from '@website-assistant/core';
import { isWebAddress, MAX_TEXT } from '@website-assistant/core/values';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';

const MINUTE = 60_000;
/** The last one that a date field can show. */
export const LAST_DATE = '9999-12-31T23:59';
/** Only a year after 9999, or before 0, is written with one. */
const HAS_SIGN = /^[+-]/u;

export const EMPTY: Draft = {
  title: '',
  body: '',
  url: null,
  startsAt: null,
  endsAt: null,
  isExact: false,
};

/** Only what somebody can write, without what else a revision holds. */
export function draftOf({ title, body, url, startsAt, endsAt, isExact }: Draft): Draft {
  return { title, body, url, startsAt, endsAt, isExact };
}

export function isSame(one: Draft, other: Draft): boolean {
  return JSON.stringify(draftOf(one)) === JSON.stringify(draftOf(other));
}

type Published = Pick<TextState, 'published' | 'startsAt' | 'endsAt'>;
export type Shown = 'draft' | 'scheduled' | 'live' | 'ended';

/** Do visitors get the public version of a text at this moment? */
export function shownOf({ published, startsAt, endsAt }: Published, now: number): Shown {
  if (published === null) {
    return 'draft';
  }
  if (startsAt !== null && now < startsAt) {
    return 'scheduled';
  }
  return endsAt !== null && now >= endsAt ? 'ended' : 'live';
}

/** How a draft would be shown if it were published now. */
export function shownIfPublished({ startsAt, endsAt }: Draft, now: number): Shown {
  return shownOf({ published: 1, startsAt, endsAt }, now);
}

/** For a date field, in the time of this computer. Empty also for a date that no field can show. */
export function inputOf(at: number | null): string {
  if (at === null) {
    return '';
  }
  const local = new Date(at - new Date(at).getTimezoneOffset() * MINUTE);
  const input = Number.isNaN(local.getTime()) ? '' : local.toISOString();
  return HAS_SIGN.test(input) ? '' : input.slice(0, LAST_DATE.length);
}

/**
 * A date that is only half typed is no date. Neither is one that never comes, such as an hour that the clocks skip in
 * spring, nor one before 1970, where the count of the server begins.
 */
export function dateOf(input: string): number | null {
  const at = new Date(input).getTime();
  return at >= 0 && inputOf(at) === input ? at : null;
}

export const DATE_FIELDS = ['startsAt', 'endsAt'] as const;
export type DateField = (typeof DATE_FIELDS)[number];

/** What the server would refuse. */
export interface Mistakes {
  /** How many letters a field has too many. A long text that was pasted must not lose its end without a word. */
  tooMany: { title: number; body: number };
  /** It is no address of a page, or too long for one. */
  badLink: boolean;
  /** The end is not after the start. */
  badEnd: boolean;
}

/** Empty fields are not a mistake yet. */
export function mistakesIn({ title, body, url, startsAt, endsAt, isExact }: Draft): Mistakes {
  const longest = isExact ? MAX_TEXT.exact : MAX_TEXT.body;
  return {
    tooMany: {
      title: Math.max(0, title.trim().length - MAX_TEXT.title),
      body: Math.max(0, body.trim().length - longest),
    },
    badLink: url !== null && !(isWebAddress(url) && url.length <= MAX_TEXT.url),
    badEnd: startsAt !== null && endsAt !== null && startsAt >= endsAt,
  };
}

export function isComplete(draft: Draft): boolean {
  const { tooMany, badLink, badEnd } = mistakesIn(draft);
  const isWrong = tooMany.title > 0 || tooMany.body > 0 || badLink || badEnd;
  return draft.title.trim() !== '' && draft.body.trim() !== '' && !isWrong;
}

/** Everything that somebody can change in a text, as one text. */
export function wholeOf({ title, body, url, startsAt, endsAt, isExact }: Draft): string {
  const rules = [
    startsAt === null ? null : `${words.texts.from}: ${day(startsAt)}`,
    endsAt === null ? null : `${words.texts.until}: ${day(endsAt)}`,
    isExact ? words.texts.exact : null,
  ];
  return [title, url, ...rules, '', body].filter((line) => line !== null).join('\n');
}
