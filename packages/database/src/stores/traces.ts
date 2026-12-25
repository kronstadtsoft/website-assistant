import { Span, type TraceStore } from '@website-assistant/core';
import { z } from 'zod';
import { change, first, insertInto, type Sql, sql, write } from '../sql.ts';

export function createTraceStore(db: Sql, workspace: string): TraceStore {
  return {
    async save({ id, kind, site, startedAt, ms, outcome, spans }) {
      const row = insertInto('trace', {
        workspace,
        id,
        kind,
        site,
        started_at: startedAt,
        ms,
        outcome,
        spans: JSON.stringify(spans),
      });
      await write(db, sql`${row} on conflict do nothing`);
    },

    async get(id) {
      const row = await first(
        db,
        sql`select * from trace where workspace = ${workspace} and id = ${id}`,
      );
      return (
        row && {
          id: row.text('id'),
          kind: row.text('kind'),
          site: row.textOrNull('site'),
          startedAt: row.number('started_at'),
          ms: row.number('ms'),
          outcome: row.text('outcome'),
          spans: row.json('spans', z.array(Span)),
        }
      );
    },

    expire: async (before) =>
      change(
        db,
        sql`delete from trace where workspace = ${workspace} and started_at < ${before} returning id`,
      ),
  };
}
