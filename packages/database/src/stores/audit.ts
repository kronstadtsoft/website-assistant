import { AUDIT_ACTIONS, type AuditEntry, type AuditStore } from '@website-assistant/core';
import { z } from 'zod';
import type { Row } from '../row.ts';
import { all, change, type Sql, sql } from '../sql.ts';
import { pageOf } from './page.ts';

const Action = z.enum(AUDIT_ACTIONS);

export function createAuditStore(db: Sql, workspace: string): AuditStore {
  return {
    async list(before, limit) {
      const older = before ? sql`and (at, id) < (${before.at}, ${before.id})` : sql``;
      const rows = await all(
        db,
        sql`select * from audit where workspace = ${workspace} ${older}
          order by at desc, id desc limit ${limit + 1}`,
      );
      return pageOf(
        rows.map((row) => entryOf(row)),
        limit,
        ({ at, id }) => ({ at, id }),
      );
    },
    expire: async (before) =>
      change(
        db,
        sql`delete from audit where workspace = ${workspace} and at < ${before} returning id`,
      ),
  };
}

function entryOf(row: Row): AuditEntry {
  const target = row.textOrNull('target_id');
  return {
    id: row.text('id'),
    at: row.number('at'),
    person: { id: row.text('person_id'), name: row.text('person_name') },
    action: Action.parse(row.text('action')),
    target: target === null ? null : { id: target, name: row.textOrNull('target_name') ?? target },
    detail: row.textOrNull('detail'),
  };
}
