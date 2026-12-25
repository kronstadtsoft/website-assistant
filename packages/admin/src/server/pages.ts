// Long lists come in pages, the newest first. Each page says where the next one begins.
import type { Cursor, Page } from '@website-assistant/core';

export const PAGES = {
  initialPageParam: null as Cursor | null,
  getNextPageParam: ({ next }: Page<unknown>): Cursor | null => next,
};

/** The place, as it goes into the address of a request. */
export function placeIn(cursor: Cursor | null): { at: string; id: string } | Record<string, never> {
  return cursor ? { at: String(cursor.at), id: cursor.id } : {};
}
