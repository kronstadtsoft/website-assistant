// What somebody looks for among the pages. It is in the address, so that it is still there on the way back from a page.
import type { PageInfo } from '@website-assistant/core';
import { fold } from '@website-assistant/core/fold';
import type { PageState } from '@website-assistant/core/values';
import type { Tone } from '../parts/state.tsx';
import { readable } from './page-name.ts';

/** Only what somebody should look at has a colour. */
export const TONES: Record<PageState, Tone> = {
  waiting: 'none',
  read: 'live',
  'left out': 'none',
  moved: 'none',
  copy: 'none',
  'not allowed': 'wait',
  'not a page': 'none',
  'too large': 'wait',
  'no text': 'wait',
  missing: 'wait',
  refused: 'bad',
  failed: 'bad',
};

export const GROUPS = ['used', 'problem', 'left out'] as const;
type Group = (typeof GROUPS)[number];

/** So many pages at a time, because a website can have 2000 of them. */
export const AT_ONCE = 100;

export interface PageFilter {
  show?: Group | undefined;
  text?: string | undefined;
  /** How many of them are on the screen, once somebody wanted more. */
  most?: number | undefined;
}

/** An address can be written by hand, so only what makes sense is taken from it. */
export function pageFilterIn({ show, text, most }: Record<string, unknown>): PageFilter {
  return {
    show: GROUPS.find((one) => one === show),
    text: typeof text === 'string' && text !== '' ? text : undefined,
    most: typeof most === 'number' && most > AT_ONCE ? most : undefined,
  };
}

export function isIn({ state, title }: Pick<PageInfo, 'state' | 'title'>, group: Group): boolean {
  switch (group) {
    case 'used': {
      return title !== null;
    }
    case 'problem': {
      return TONES[state] === 'wait' || TONES[state] === 'bad';
    }
    case 'left out': {
      return state === 'left out';
    }
  }
}

export function matching(pages: PageInfo[], { show, text = '' }: PageFilter): PageInfo[] {
  const wanted = fold(readable(text.trim()));
  return pages
    .filter((page) => show === undefined || isIn(page, show))
    .filter(({ url, title }) => fold(`${title ?? ''} ${readable(url)}`).includes(wanted));
}
