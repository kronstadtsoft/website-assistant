import { z } from 'zod';
import { refusalOf } from '../guard.ts';
import { type Results, type Sql, type Statement, sql } from '../sql.ts';

/** The part of `pg` and of PGlite that is needed here. */
export interface PgLike {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
}
/** Gives one connection for the time of one piece of work. */
export type Connect = <T>(work: (connection: PgLike) => Promise<T>) => Promise<T>;

/**
 * Every change waits for this lock, which only this product uses, and so sees everything that was changed before.
 * Without it, two changes at once could both find that they may go on.
 */
const LOCK = 7_383_201_126;

export function postgres(connect: Connect): Sql {
  return {
    dialect: 'postgres',
    read: async (statements) =>
      connect(async (connection) =>
        transaction(connection, 'begin isolation level repeatable read read only', statements),
      ),
    write: async (statements) =>
      connect(async (connection) => {
        const lock = sql`select pg_advisory_xact_lock(${LOCK})`;
        // At a higher level, what a change sees would be from before it waited.
        const begin = 'begin isolation level read committed';
        const [, ...results] = await transaction(connection, begin, [lock, ...statements]);
        return results;
      }),
  };
}

async function transaction(
  connection: PgLike,
  begin: string,
  statements: Statement[],
): Promise<Results> {
  await connection.query(begin);
  try {
    const results: Results = [];
    for (const statement of statements) {
      const text = statement.render((place) => `$${place}`);
      const { rows } = await connection.query(text, [...statement.values]);
      results.push(rows);
    }
    await connection.query('commit');
    return results;
  } catch (error) {
    // The first error says what went wrong. A connection that is gone cannot roll back, and needs not.
    await Promise.allSettled([connection.query('rollback')]);
    throw refusalFrom(error) ?? error;
  }
}

const NotNullViolation = z.object({
  code: z.literal('23502'),
  table: z.literal('refusal'),
  column: z.string(),
});

function refusalFrom(error: unknown): Error | null {
  const violation = NotNullViolation.safeParse(error);
  return violation.success ? refusalOf(violation.data.column) : null;
}
