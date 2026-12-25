// A site goes at once. Its conversations can be too many for one transaction, so they go after it, in steps.
import type { SiteStore } from '@website-assistant/core';
import { unchanged } from '../guard.ts';
import { all, insertInto, type Sql, sql, write, writeThenRead } from '../sql.ts';
import { acting } from './act.ts';
import { deletedSite, oneSite } from './site-rows.ts';

/** How many conversations go in one step, with all their questions. */
const STEP = 500;

export function createDeletedSites(
  db: Sql,
  workspace: string,
): Pick<SiteStore, 'remove' | 'deleted' | 'clear'> {
  return {
    async remove(act, { id, expected }) {
      const site = oneSite(workspace, id);
      await write(
        db,
        ...acting(workspace, act, { action: 'site.deleted', target: { id, name: id } }),
        ...unchanged(site, sql`decided = ${expected}`),
        insertInto('deleted_site', { workspace, id }),
        sql`delete from ${site}`,
      );
    },

    async deleted() {
      const rows = await all(
        db,
        sql`select id from deleted_site where workspace = ${workspace} order by id`,
      );
      return rows.map((row) => row.text('id'));
    },

    async clear(id) {
      const one = deletedSite(workspace, id);
      const next = sql`select id from conversation
        where workspace = ${workspace} and site = ${id} and exists (select 1 from ${one})
        limit ${STEP}`;
      const [left] = await writeThenRead(
        db,
        [
          sql`delete from conversation where workspace = ${workspace} and id in (${next})`,
          sql`delete from ${one} and not exists (
            select 1 from conversation where workspace = ${workspace} and site = ${id}
          )`,
        ],
        sql`select 1 from ${one}`,
      );
      return left.length === 0;
    },
  };
}
