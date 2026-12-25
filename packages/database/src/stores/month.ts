import { monthOf } from '@website-assistant/core';
import { type Statement, sql } from '../sql.ts';

/** Also later days than this one: two answers that begin at midnight can come in any order. */
export function inMonthOf(day: string): Statement {
  const { first, last } = monthOf(day);
  return sql`day >= ${first} and day <= ${last}`;
}
