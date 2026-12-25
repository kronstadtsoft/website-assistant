import { z } from 'zod';
import { visible } from './plain-text.ts';

export interface Issue {
  path: string;
  message: string;
}

/** What somebody sent has another form than it must have. */
export class NotValidError extends Error {
  override name = 'NotValidError';
  readonly issues: Issue[];

  constructor(issues: Issue[]) {
    super(`not valid: ${issues.map(({ path }) => path).join(', ')}`);
    this.issues = issues;
  }
}

/** No database can keep these: the sign zero, and one half of a sign that takes two, such as of an emoji that was cut. */
const NOT_KEPT = /[\0\p{Cs}]/gu;

/** What somebody types into a field. Something must be there to see, and it is kept without spaces around it. */
export function written(max: number): z.ZodString {
  return z
    .string()
    .overwrite((text) => text.replaceAll(NOT_KEPT, '').trim())
    .max(max)
    .refine((text) => visible(text).trim() !== '', 'must not be empty');
}

/** Checks what comes from a person. The NotValidError says where the mistakes are, never what was written. */
export function parse<T>(form: z.ZodType<T>, value: unknown): T {
  const result = form.safeParse(value);
  if (!result.success) {
    throw new NotValidError(
      result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
    );
  }
  return result.data;
}
