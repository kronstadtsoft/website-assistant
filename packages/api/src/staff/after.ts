import type { Cursor } from '@website-assistant/core';
import { z } from 'zod';
import { Whole } from '../shared/valid.ts';

/** How many letters an identifier in an address can have. */
export const MAX_ID = 100;

/** Where the page before ended, as `at` and `id` in the address. Without both, a list starts at its newest entry. */
export const After = z.object({
  at: Whole.optional(),
  id: z.string().min(1).max(MAX_ID).optional(),
});

export function cursorOf({ at, id }: z.infer<typeof After>): Cursor | null {
  return at === undefined || id === undefined ? null : { at, id };
}
