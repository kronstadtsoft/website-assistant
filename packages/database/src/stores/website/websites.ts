import {
  isLeftOut,
  isUnder,
  PAGE_STATES,
  type PageInfo,
  type PageState,
  ruleOf,
  type WebsiteSettings,
  type WebsiteState,
  type WebsiteStore,
} from '@website-assistant/core';
import { placeOf } from '@website-assistant/core/website-address';
import { z } from 'zod';
import { refuseUnless, unchanged } from '../../guard.ts';
import type { Row } from '../../row.ts';
import {
  all,
  change,
  first,
  insertInto,
  join,
  read,
  type Sql,
  type Statement,
  sql,
  write,
} from '../../sql.ts';
import { acting } from '../act.ts';
import { siteIsThere } from '../site-rows.ts';
import { changeWebsite, oneWebsite, pagesWithTexts, settingsOf } from './website-rows.ts';

const State = z.enum(PAGE_STATES);
const INFO = sql`page.id, page.url, state, title, changed_at`;

export function createWebsiteStore(db: Sql, workspace: string): WebsiteStore {
  return {
    ...forStaff(db, workspace),

    async save(act, { site, expected, settings }) {
      const website = oneWebsite(workspace, site);
      const name = settings?.address ?? sql`coalesce((select address from ${website}), '')`;
      const action = settings ? 'website.saved' : 'website.removed';
      await write(
        db,
        ...acting(workspace, act, { action, target: { id: site, name } }),
        refuseUnless(siteIsThere(workspace, site), 'not found'),
        sql`${insertInto('website', { workspace, site, leave_out: '[]', rhythm: 'day', saved: 0 })}
          on conflict do nothing`,
        ...unchanged(website, sql`saved = ${expected}`),
        ...(settings
          ? readFrom(workspace, site, { settings, now: act.at })
          : stop(workspace, site)),
      );
    },

    async readNow(act, { site, expected }) {
      const website = oneWebsite(workspace, site);
      const target = { id: site, name: sql`(select address from ${website})` };
      await write(
        db,
        ...acting(workspace, act, { action: 'website.read', target }),
        ...unchanged(sql`${website} and address is not null`, sql`saved = ${expected}`),
        changeWebsite(workspace, site, sql`next_at = ${act.at}`),
      );
    },

    async expire(now) {
      return change(
        db,
        sql`delete from page_text where workspace = ${workspace} and expires_at <= ${now}
          returning page`,
      );
    },
  };
}

function forStaff(
  db: Sql,
  workspace: string,
): Pick<WebsiteStore, 'read' | 'pages' | 'page' | 'failing'> {
  return {
    async read(site, now) {
      const row = await first(
        db,
        sql`select website.*, case when exists (select 1 from page_text
              where page_text.workspace = site.workspace and page_text.site = site.id
                and expires_at > ${now}) then 1 else 0 end as is_used
          from site left join website on website.workspace = site.workspace and website.site = site.id
          where site.workspace = ${workspace} and site.id = ${site}`,
      );
      return row && stateOf(row, now);
    },

    async pages(site, now) {
      const [[website], rows] = await read(
        db,
        sql`select * from ${oneWebsite(workspace, site)}`,
        sql`select ${INFO} from ${pagesWithTexts(workspace, now)} and page.site = ${site}
          order by path, page.id`,
      );
      const settings = website ? settingsOf(website) : null;
      return rows.map((row) => infoOf(row, settings));
    },

    async page(id, now) {
      const site = sql`(select site from page where workspace = ${workspace} and id = ${id})`;
      const [[website], [row]] = await read(
        db,
        sql`select * from ${oneWebsite(workspace, site)}`,
        sql`select ${INFO}, page.site, page_text.read_at, body
          from ${pagesWithTexts(workspace, now)} and page.id = ${id}`,
      );
      return row
        ? {
            ...infoOf(row, website ? settingsOf(website) : null),
            site: row.text('site'),
            readAt: row.numberOrNull('read_at'),
            body: row.textOrNull('body'),
          }
        : null;
    },

    async failing() {
      const rows = await all(
        db,
        sql`select site, failing_since from website
          where workspace = ${workspace} and address is not null and failing_since is not null`,
      );
      return rows.map((row) => ({ site: row.text('site'), since: row.number('failing_since') }));
    },
  };
}

/** Whoever is reading it now has other settings. The next run goes on, or begins again if the address is another one. */
function readFrom(
  workspace: string,
  site: string,
  { settings, now }: { settings: WebsiteSettings; now: number },
): Statement[] {
  const { address, rhythm, leaveOut } = settings;
  const isSame = sql`address = ${address}`;
  return [
    ...takeOff(workspace, site, settings),
    changeWebsite(
      workspace,
      site,
      sql`address = ${address}, rhythm = ${rhythm}, leave_out = ${JSON.stringify(leaveOut)},
        saved = saved + 1, run = null, until = 0, next_at = ${now},
        began_at = case when ${isSame} then began_at end,
        failing_since = case when ${isSame} then failing_since end,
        skipped = case when ${isSame} then skipped else 0 end`,
    ),
  ];
}

/**
 * Visitors get nothing any more of what staff left out. The rules are about the website that is read from now on, also when
 * the page was read as a part of another one.
 */
function takeOff(
  workspace: string,
  site: string,
  { address, leaveOut }: WebsiteSettings,
): Statement[] {
  if (leaveOut.length === 0) {
    return [];
  }
  const { origins, folder } = placeOf(address);
  const isOfWebsite = origins.map((origin) => beginsWith(sql`url`, `${origin}/`));
  const isMeant = leaveOut.map((rule) => {
    const { path, isStart } = ruleOf(rule);
    return isStart ? beginsWith(sql`path`, path) : sql`path = ${path}`;
  });
  return [
    sql`delete from page_text where workspace = ${workspace} and page in (
      select id from page where workspace = ${workspace} and site = ${site}
        and (${join(isOfWebsite, ' or ')}) and ${beginsWith(sql`path`, folder)}
        and (${join(isMeant, ' or ')}))`,
  ];
}

function beginsWith(column: Statement, start: string): Statement {
  return sql`substr(${column}, 1, ${start.length}) = ${start}`;
}

function stop(workspace: string, site: string): Statement[] {
  return [
    changeWebsite(
      workspace,
      site,
      sql`address = null, leave_out = '[]', saved = saved + 1, run = null, until = 0, skipped = 0,
        began_at = null, worked_at = null, read_at = null, failing_since = null`,
    ),
    sql`delete from page where workspace = ${workspace} and site = ${site}`,
  ];
}

function stateOf(row: Row, now: number): WebsiteState {
  const settings = settingsOf(row);
  const nextAt = row.numberOrNull('next_at') ?? 0;
  const beganAt = row.numberOrNull('began_at');
  return {
    settings,
    saved: row.numberOrNull('saved') ?? 0,
    isAtWork: settings !== null && (beganAt !== null || nextAt <= now),
    nextAt,
    beganAt,
    workedAt: row.numberOrNull('worked_at'),
    readAt: row.numberOrNull('read_at'),
    failingSince: row.numberOrNull('failing_since'),
    skipped: row.numberOrNull('skipped') ?? 0,
    isUsed: row.flag('is_used'),
  };
}

function infoOf(row: Row, settings: WebsiteSettings | null): PageInfo {
  const [url, title] = [row.text('url'), row.textOrNull('title')];
  const isOut =
    settings !== null && isUnder(settings.address, url) && isLeftOut(settings.leaveOut, url);
  return {
    id: row.text('id'),
    url,
    state: isOut ? 'left out' : lastOf(row, title),
    title,
    changedAt: row.numberOrNull('changed_at'),
  };
}

/** Nobody has the text of a page that staff left out until now, or whose text was too old. */
function lastOf(row: Row, title: string | null): PageState {
  const state = State.parse(row.text('state'));
  return state === 'read' && title === null ? 'waiting' : state;
}
