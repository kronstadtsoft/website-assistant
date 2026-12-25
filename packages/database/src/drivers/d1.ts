import { refusalIn } from '../guard.ts';
import type { Results, Sql, Statement } from '../sql.ts';

/** The part of Cloudflare's D1 that is needed here, so that this package does not depend on Cloudflare. */
export interface D1Like<Prepared> {
  prepare: (text: string) => { bind: (...values: unknown[]) => Prepared };
  batch: (statements: Prepared[]) => Promise<{ results: Record<string, unknown>[] }[]>;
}

/** A batch is one transaction, and D1 carries out one after the other. */
export function d1<Prepared>(database: D1Like<Prepared>): Sql {
  async function batch(statements: Statement[]): Promise<Results> {
    const prepared = statements.map((statement) =>
      database.prepare(statement.render((place) => `?${place}`)).bind(...statement.values),
    );
    try {
      const answers = await database.batch(prepared);
      return answers.map(({ results }) => results);
    } catch (error) {
      throw refusalIn(error) ?? error;
    }
  }
  return { dialect: 'sqlite', read: batch, write: batch };
}
