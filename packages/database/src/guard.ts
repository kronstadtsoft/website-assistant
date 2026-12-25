// A change says first what must be true for it. If that is not so, the whole transaction is undone.
// Both databases check it at the moment of the change, so two people at once can never both be right.
import { REFUSED, type Refused, RefusedError } from '@website-assistant/core';
import { raw, type Statement, sql } from './sql.ts';

/**
 * The table `refusal` has a column for each reason. It takes no row without a value, and it stays empty.
 * An unknown condition, such as a comparison with nothing, counts as false.
 */
export function refuseUnless(condition: Statement, reason: Refused): Statement {
  return sql`insert into refusal (${raw(columnOf(reason))})
    select null where (${condition}) is not true`;
}

/** The row is there, and still as whoever changes it has seen it. `row` is such as "site where id = 'shop'". */
export function unchanged(row: Statement, asSeen: Statement): Statement[] {
  return [
    refuseUnless(sql`exists (select 1 from ${row})`, 'not found'),
    refuseUnless(sql`exists (select 1 from ${row} and ${asSeen})`, 'changed'),
  ];
}

/** What a driver throws when the database refused a row of this column. Null when it was another error. */
export function refusalOf(column: string | undefined): RefusedError | null {
  const reason = REFUSED.find((one) => columnOf(one) === column);
  return reason === undefined ? null : new RefusedError(reason);
}

/** SQLite names the column only in its message. */
export function refusalIn(error: unknown): RefusedError | null {
  const message = error instanceof Error ? error.message : '';
  return refusalOf(/constraint failed: refusal\.(?<column>\w+)/u.exec(message)?.groups?.['column']);
}

function columnOf(reason: Refused): string {
  return reason.replaceAll(' ', '_');
}
