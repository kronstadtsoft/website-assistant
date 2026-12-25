import { all, first, insertInto, raw, type Sql, sql, write } from '../sql.ts';
import { STEPS } from './steps.ts';

/** The statements of each step, in the words of this kind of database. */
export function stepsFor(dialect: Sql['dialect']): string[][] {
  return STEPS.map((step) => step.map((statement) => translate(statement, dialect)));
}

/** SQLite has only one kind of whole number. */
function translate(statement: string, dialect: Sql['dialect']): string {
  return dialect === 'sqlite'
    ? statement.replaceAll(/\bbigint\b/gu, 'integer').replaceAll('double precision', 'real')
    : statement;
}

/**
 * Brings a database to the newest step. Returns how many steps were made.
 * On Cloudflare, Wrangler does this with the files made from the same steps.
 */
export async function migrate(db: Sql): Promise<number> {
  await write(db, raw('create table if not exists migration (number integer primary key)'));
  const made = await all(db, sql`select number from migration`);
  const done = new Set(made.map((row) => row.number('number')));
  let count = 0;
  for (const [index, step] of stepsFor(db.dialect).entries()) {
    const number = index + 1;
    if (!done.has(number)) {
      count += await make(db, number, step);
    }
  }
  return count;
}

/** Two programs can start at the same time. Whoever comes second finds the tables there, and has nothing to do. */
async function make(db: Sql, number: number, step: string[]): Promise<number> {
  const statements = step.map((statement) => raw(statement));
  try {
    await write(db, ...statements, insertInto('migration', { number }));
    return 1;
  } catch (error) {
    const made = await first(db, sql`select number from migration where number = ${number}`);
    if (made) {
      return 0;
    }
    throw error;
  }
}
