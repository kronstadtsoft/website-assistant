import type { Cursor, Page } from '@website-assistant/core';

/** For a list that was asked for one entry more than it shows, so that nobody loads an empty last page. */
export function pageOf<T>(found: T[], limit: number, placeOf: (entry: T) => Cursor): Page<T> {
  const entries = found.slice(0, limit);
  const last = entries.at(-1);
  return { entries, next: last !== undefined && found.length > limit ? placeOf(last) : null };
}
