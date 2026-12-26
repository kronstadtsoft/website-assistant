// The parts of a statement that are about a site.
import { type Site, StoredSettings } from '@website-assistant/core';
import type { Row } from '../row.ts';
import { type Statement, sql } from '../sql.ts';

export function oneSite(workspace: string, id: string): Statement {
  return sql`site where workspace = ${workspace} and id = ${id}`;
}

/** A site that staff removed, and that still has something to clear. */
export function deletedSite(workspace: string, id: string): Statement {
  return sql`deleted_site where workspace = ${workspace} and id = ${id}`;
}

export function siteIsOn(workspace: string, id: string | Statement): Statement {
  return sql`exists (
    select 1 from site where workspace = ${workspace} and id = ${id} and version is not null
  )`;
}

export function siteIsThere(workspace: string, id: string): Statement {
  return sql`exists (select 1 from ${oneSite(workspace, id)})`;
}

/** Without a look when the release before saved them. */
const SETTINGS = sql`coalesce(site_version.with_look, site_version.settings) as settings`;

/** With the settings that visitors get, or would get if the site were on. */
export function chosenSites(workspace: string, which: Statement): Statement {
  return sql`select site.*, site_version.number, ${SETTINGS} from site
    join site_version on site_version.workspace = site.workspace and site_version.site = site.id
      and site_version.number = coalesce(site.version, site.was_version, site.latest)
    where site.workspace = ${workspace} and ${which}`;
}

/** The site as visitors get it. No row when it is off. */
export function currentSite(workspace: string, id: string): Statement {
  return sql`select site.id, ${SETTINGS} from site
    join site_version on site_version.workspace = site.workspace and site_version.site = site.id
      and site_version.number = site.version
    where site.workspace = ${workspace} and site.id = ${id}`;
}

export function siteOf(row: Row): Site {
  return { id: row.text('id'), settings: row.json('settings', StoredSettings) };
}
