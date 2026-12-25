import { z } from 'zod';
import { Moment } from '../shared/time.ts';
import { written } from '../shared/valid.ts';
import { isWebAddress, MAX_TEXT } from '../shared/values.ts';

/** What staff write. Every change makes a new revision; nothing is edited in place. */
export const Draft = z
  .strictObject({
    title: written(MAX_TEXT.title),
    body: written(MAX_TEXT.body),
    url: z
      .string()
      .max(MAX_TEXT.url)
      .refine(isWebAddress, 'must be an address that starts with https://')
      .nullable(),
    startsAt: Moment.nullable(),
    endsAt: Moment.nullable(),
    /** Visitors get the whole text word for word when it answers their question. */
    isExact: z.boolean(),
  })
  .refine(({ body, isExact }) => !isExact || body.length <= MAX_TEXT.exact, {
    path: ['body'],
    error: `can have at most ${MAX_TEXT.exact} letters when it is shown word for word`,
  })
  .refine(({ startsAt, endsAt }) => startsAt === null || endsAt === null || startsAt < endsAt, {
    path: ['endsAt'],
    error: 'must be after the start',
  });
export type Draft = z.infer<typeof Draft>;
