import { filesOf, type LookFileStore, type SiteSettings } from '@website-assistant/core';
import { refuseUnless } from '../guard.ts';
import {
  change,
  first,
  insertInto,
  positionOf,
  type Sql,
  type Statement,
  sql,
  write,
} from '../sql.ts';
import { allowed } from './act.ts';

export function createLookFileStore(db: Sql, workspace: string): LookFileStore {
  return {
    async get(id) {
      const row = await first(db, sql`select data from ${oneFile(workspace, id)}`);
      return row && { id, data: Uint8Array.fromBase64(row.text('data')) };
    },

    async keep({ at, person }, files) {
      const rows = files.map(({ id, data }) => {
        const row = insertInto('look_file', {
          workspace,
          id,
          data: data.toBase64(),
          created_at: at,
        });
        // Its day starts again.
        return sql`${row} on conflict (workspace, id) do update set created_at = excluded.created_at`;
      });
      await write(db, ...allowed(workspace, person), ...rows);
    },

    async expire(before) {
      return change(
        db,
        sql`delete from look_file where workspace = ${workspace} and created_at < ${before}
          and not exists (
            select 1 from site_version where site_version.workspace = look_file.workspace
              and ${positionOf(db.dialect)}(site_version.with_look, look_file.id) > 0
          )
          returning id`,
      );
    },
  };
}

/** A look can be saved only while its pictures and fonts are there. */
export function needsLookFiles(workspace: string, { look }: SiteSettings): Statement[] {
  return filesOf(look).map((id) =>
    refuseUnless(sql`exists (select 1 from ${oneFile(workspace, id)})`, 'not found'),
  );
}

function oneFile(workspace: string, id: string): Statement {
  return sql`look_file where workspace = ${workspace} and id = ${id}`;
}
