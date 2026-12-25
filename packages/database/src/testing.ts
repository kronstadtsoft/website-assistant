// Databases for tests, without a server.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { type PgLike, postgres } from './drivers/postgres.ts';
import { refusalIn } from './guard.ts';
import { migrate } from './migrations/migrate.ts';
import type { Results, Sql, Statement } from './sql.ts';

const MAX_VALUES = 100;

/** A new, empty database with the newest tables. */
export async function memoryDatabase(): Promise<Sql> {
  const db = memory();
  await migrate(db);
  return db;
}

export function memory(): Sql {
  const sqlite = new DatabaseSync(':memory:');
  async function batch(statements: Statement[]): Promise<Results> {
    refuseAsD1(statements);
    sqlite.exec('begin');
    try {
      const results = statements.map((statement) =>
        sqlite
          .prepare(statement.render((place) => `?${place}`))
          .all(...statement.values.map((value) => sqliteValue(value))),
      );
      sqlite.exec('commit');
      return results;
    } catch (error) {
      sqlite.exec('rollback');
      throw refusalIn(error) ?? error;
    }
  }
  return { dialect: 'sqlite', read: batch, write: batch };
}

/** D1 has limits that SQLite does not have. A test must fail here and not only at Cloudflare. */
function refuseAsD1(statements: Statement[]): void {
  if (statements.length === 0) {
    throw new Error('D1 refuses a batch without statements');
  }
  if (statements.some(({ values }) => values.length > MAX_VALUES)) {
    throw new Error(`D1 takes ${MAX_VALUES} values in a statement`);
  }
}

/** PostgreSQL inside this process has one connection, so its transactions must wait for each other. */
export function oneConnection(connection: PgLike): Sql {
  let last: Promise<unknown> = Promise.resolve();
  return postgres(async (work) => {
    const before = last;
    const next = (async () => {
      await before;
      return work(connection);
    })();
    last = Promise.allSettled([next]);
    return next;
  });
}

function sqliteValue(value: unknown): SQLInputValue {
  if (value === null || typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  // D1 refuses the same values.
  throw new TypeError(`${typeof value} cannot be stored`);
}
