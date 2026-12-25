// What visitors are answered from: the published texts of staff, and the pages of the website.
import { type PublishedText, type RevisionRef, SOURCES } from '@website-assistant/core';
import { z } from 'zod';
import type { Row } from '../../row.ts';
import { anyOf, type Sql, type Statement, sql } from '../../sql.ts';
import { siteIsOn } from '../site-rows.ts';

const Kind = z.enum(SOURCES);

interface Which {
  now: number;
  /** Of all sites when it is not here, also of those that are off. */
  site?: string | Statement;
  /** Only the texts with these identifiers, such as "(select id from ...)". */
  ids?: Statement;
}

/** The revision of a text is the published one, and the moment is within its dates. */
export function live(workspace: string, { now, site, ids }: Which): Statement {
  const ofSite = site === undefined ? sql`` : sql`and site = ${site}`;
  return sql`(
    select 'text' as kind, item.site, item.id, revision.number, revision.title, revision.body, revision.url,
      revision.is_exact
    from site_text item
    join revision on revision.workspace = item.workspace
      and revision.text_id = item.id and revision.number = item.published
    where item.workspace = ${workspace} ${ofSite} ${ids ? sql`and item.id in ${ids}` : sql``}
      and (revision.starts_at is null or revision.starts_at <= ${now})
      and (revision.ends_at is null or revision.ends_at > ${now})
    union all
    select 'page', site, page, changed_at, title, body, url, 0 from page_text
    where workspace = ${workspace} and expires_at > ${now} ${ofSite}
      ${ids ? sql`and page in ${ids}` : sql``}
  ) as live`;
}

/** All of a site, in any order. Nothing, unless `when` is true. */
export function publishedTexts(
  workspace: string,
  { site, now, when = sql`true` }: { site: string; now: number; when?: Statement },
): Statement {
  return sql`select * from ${live(workspace, { now, site })} where ${when}`;
}

export function publishedOf(row: Row): PublishedText {
  return {
    kind: Kind.parse(row.text('kind')),
    textId: row.text('id'),
    revision: row.number('number'),
    title: row.text('title'),
    body: row.text('body'),
    url: row.textOrNull('url'),
    isExact: row.flag('is_exact'),
  };
}

/** True only if the site is on and every one of these revisions is what visitors get. */
export function allPublished(
  db: Sql,
  workspace: string,
  { site, refs, now }: { site: Statement; refs: RevisionRef[]; now: number },
): Statement {
  const ids = anyOf(
    db,
    refs.map(({ textId }) => textId),
  );
  const names = new Set(refs.map(({ textId, revision }) => `${textId} ${revision}`));
  return sql`${siteIsOn(workspace, site)} and (
    select count(*) from ${live(workspace, { now, site, ids })}
      where id || ' ' || number in ${anyOf(db, [...names])}
  ) = ${names.size}`;
}
