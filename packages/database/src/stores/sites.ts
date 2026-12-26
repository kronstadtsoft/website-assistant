import {
  type Act,
  type Database,
  type SiteSettings,
  type SiteStore,
  StoredSettings,
  withoutLook,
} from '@website-assistant/core';
import { refuseUnless, unchanged } from '../guard.ts';
import { all, first, insertInto, type Sql, type Statement, sql, write } from '../sql.ts';
import { acting } from './act.ts';
import { createDeletedSites } from './deleted-sites.ts';
import { createLookFileStore, needsLookFiles } from './look-files.ts';
import {
  chosenSites,
  currentSite,
  deletedSite,
  oneSite,
  siteIsThere,
  siteOf,
} from './site-rows.ts';

/** The sites, and the files that their looks use. */
export function createSiteStores(
  db: Sql,
  workspace: string,
): Pick<Database, 'sites' | 'lookFiles'> {
  return {
    sites: createSiteStore(db, workspace),
    lookFiles: createLookFileStore(db, workspace),
  };
}

function createSiteStore(db: Sql, workspace: string): SiteStore {
  return {
    ...createDeletedSites(db, workspace),

    async current(id) {
      const row = await first(db, currentSite(workspace, id));
      return row && siteOf(row);
    },

    async list() {
      const rows = await all(db, sql`${chosenSites(workspace, sql`true`)} order by site.id`);
      return rows.map((row) => ({
        id: row.text('id'),
        version: row.numberOrNull('version'),
        latest: row.number('latest'),
        before: row.numberOrNull('was_version'),
        shown: row.number('number'),
        decided: row.number('decided'),
        settings: row.json('settings', StoredSettings),
      }));
    },

    async create(act, { id, settings }) {
      await write(
        db,
        ...acting(workspace, act, { action: 'site.created', target: nameOf(id, settings) }),
        refuseUnless(sql`not ${siteIsThere(workspace, id)}`, 'taken'),
        refuseUnless(sql`not exists (select 1 from ${deletedSite(workspace, id)})`, 'taken'),
        ...needsLookFiles(workspace, settings),
        insertInto('site', {
          workspace,
          id,
          version: 1,
          latest: 1,
          decided: 0,
          created_at: act.at,
        }),
        insertVersion(workspace, act, { id, settings }),
      );
    },

    async save(act, { id, expected, settings }) {
      const site = oneSite(workspace, id);
      const detail = sql`(select cast(latest + 1 as text) from ${site})`;
      await write(
        db,
        ...acting(workspace, act, { action: 'site.saved', target: nameOf(id, settings), detail }),
        ...unchanged(site, sql`decided = ${expected}`),
        ...needsLookFiles(workspace, settings),
        sql`update site set latest = latest + 1, decided = decided + 1,
            version = case when version is null then version else latest + 1 end,
            was_version = case when was_version is null then was_version else latest + 1 end
          where workspace = ${workspace} and id = ${id}`,
        insertVersion(workspace, act, { id, settings }),
      );
    },

    async use(act, { id, version, expected }) {
      const action = version === null ? 'site.off' : 'site.on';
      const site = oneSite(workspace, id);
      const found = version === null ? site : sql`${site} and ${isSaved(workspace, id, version)}`;
      await write(
        db,
        ...acting(workspace, act, { action, target: { id, name: id }, detail: version }),
        ...unchanged(found, sql`decided = ${expected}`),
        sql`update site set version = ${version}, was_version = null, decided = decided + 1
          where workspace = ${workspace} and id = ${id}`,
      );
    },
  };
}

function nameOf(id: string, { name }: SiteSettings): { id: string; name: string } {
  return { id, name };
}

/** The newest version of a site. Its number is already in the row of the site. */
function insertVersion(
  workspace: string,
  { at, person }: Act,
  { id, settings }: { id: string; settings: SiteSettings },
): Statement {
  return insertInto('site_version', {
    workspace,
    site: id,
    number: sql`(select latest from ${oneSite(workspace, id)})`,
    settings: JSON.stringify(withoutLook(settings)),
    with_look: JSON.stringify(settings),
    author: person.name,
    created_at: at,
  });
}

function isSaved(workspace: string, id: string, version: number): Statement {
  return sql`exists (select 1 from site_version
    where workspace = ${workspace} and site = ${id} and number = ${version})`;
}
