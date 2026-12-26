// The parts of a statement that are about a site.
import { type Site, type SiteSettings, StoredSettings } from '@website-assistant/core';
import { z } from 'zod';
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

const SETTINGS = sql`site_version.settings, site_version.with_look`;
/** Only this release writes a look there. */
const Newest = z.looseObject({ look: z.unknown().optional() });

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
  return { id: row.text('id'), settings: settingsOf(row) };
}

/** As this release saved them, or as one before it did: version 0.3 beside it, and version 0.2 without a look. */
export function settingsOf(row: Row): SiteSettings {
  const isNewest = row.json('settings', Newest).look !== undefined;
  const before = isNewest ? null : row.jsonOrNull('with_look', StoredSettings);
  return before ?? row.json('settings', StoredSettings);
}
