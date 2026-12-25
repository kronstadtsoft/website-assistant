import {
  type KnownPage,
  PAGE_STATES,
  type PageToRead,
  pathOf,
  RANK,
  type ReadPage,
  type Round,
  type RoundStore,
} from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { z } from 'zod';
import { refuseUnless } from '../../guard.ts';
import type { Row } from '../../row.ts';
import { all, anyOf, insertInto, join, type Sql, type Statement, sql, write } from '../../sql.ts';
import { jobIsThere } from '../jobs.ts';
import { changeWebsite, pagesWithTexts, settingsOf } from './website-rows.ts';

/** A statement takes 100 values, and each page brings four. */
const PAGES_IN_STATEMENT = 20;

export function createRoundStore(db: Sql, workspace: string): RoundStore {
  return {
    ...reading(db, workspace),

    async take(run, now, until) {
      const isDue = sql`address is not null and (began_at is not null or next_at <= ${now})`;
      const mayRead = sql`workspace = ${workspace} and not ${jobIsThere(workspace, 'restore')}`;
      const [[taken], [busy]] = await write(
        db,
        sql`update website set run = ${run}, until = ${until},
            round = case when began_at is null then round + 1 else round end,
            listing = case when began_at is null then null else listing end,
            began_at = coalesce(began_at, ${now})
          where ${mayRead}
            and site = (select site from website
              where workspace = ${workspace} and until <= ${now} and ${isDue}
              order by until, site limit 1)
          returning site, round, address, leave_out, rhythm, began_at, listing`,
        sql`select site from website where ${mayRead} and until > ${now} and ${isDue} limit 1`,
      );
      if (taken) {
        return roundOf(taken, run);
      }
      return busy ? 'busy' : null;
    },

    async pages(site, now) {
      const rows = await all(
        db,
        sql`select page.id, page.url, state, rank, found, tried, tries, done, title,
            hash, length(body) as letters
          from ${pagesWithTexts(workspace, now)} and page.site = ${site}`,
      );
      return rows.map((row) => pageOf(row));
    },
  };
}

function reading(db: Sql, workspace: string): Omit<RoundStore, 'take' | 'pages'> {
  return {
    async begin(round, { found, list }) {
      await write(
        db,
        stillReading(workspace, round),
        ...addPages(workspace, round, found),
        changeWebsite(workspace, round.site, sql`listing = ${list}`),
      );
    },

    async try(round, ids) {
      const { number } = round;
      await write(
        db,
        stillReading(workspace, round),
        sql`update page set tried = ${number},
            tries = case when tried = ${number} then tries + 1 else 1 end
          where workspace = ${workspace} and id in ${anyOf(db, ids)}`,
      );
    },

    async save(round, page, { found, outdated }) {
      await write(
        db,
        stillReading(workspace, round),
        ...addPages(workspace, round, found),
        sql`update page set state = ${page.state}, done = ${round.number}, tries = 0
          where workspace = ${workspace} and id = ${page.id}`,
        ...keepText(workspace, round, page),
        sql`delete from page_text
          where workspace = ${workspace} and page in ${anyOf(db, outdated)}`,
      );
    },

    async leave(round, now) {
      await write(
        db,
        stillReading(workspace, round),
        giveBack(workspace, round, sql`until = ${now}, worked_at = ${now}`),
      );
    },

    async end(round, { now, nextAt, wentWell, skipped, gone }) {
      const result = wentWell
        ? sql`read_at = ${now}, failing_since = null`
        : sql`failing_since = coalesce(failing_since, ${now})`;
      await write(
        db,
        stillReading(workspace, round),
        sql`delete from page where workspace = ${workspace} and id in ${anyOf(db, gone)}`,
        giveBack(
          workspace,
          round,
          sql`until = ${now}, worked_at = ${now}, began_at = null, next_at = ${nextAt},
            skipped = ${skipped}, ${result}`,
        ),
      );
    },
  };
}

const State = z.enum(PAGE_STATES).exclude(['left out']);
const Rank = z.literal(Object.values(RANK));
const Listing = z.enum(['tried', 'broken', 'whole']).nullable();

function pageOf(row: Row): KnownPage {
  const hash = row.textOrNull('hash');
  return {
    id: row.text('id'),
    url: row.text('url'),
    state: State.parse(row.text('state')),
    rank: Rank.parse(row.number('rank')),
    found: row.number('found'),
    tried: row.number('tried'),
    tries: row.number('tries'),
    done: row.number('done'),
    text: hash === null ? null : { title: row.text('title'), hash, letters: row.number('letters') },
  };
}

function roundOf(row: Row, run: string): Round {
  return {
    run,
    site: row.text('site'),
    number: row.number('round'),
    settings: must(settingsOf(row)),
    beganAt: row.number('began_at'),
    list: Listing.parse(row.textOrNull('listing')),
  };
}

function stillReading(workspace: string, { site, run }: Round): Statement {
  return refuseUnless(
    sql`exists (select 1 from website
      where workspace = ${workspace} and site = ${site} and run = ${run})`,
    'changed',
  );
}

function giveBack(workspace: string, { site }: Round, changes: Statement): Statement {
  return changeWebsite(workspace, site, sql`run = null, ${changes}`);
}

/** Those that are there already are noted as still on the website. */
function addPages(workspace: string, { site, number }: Round, found: PageToRead[]): Statement[] {
  const statements: Statement[] = [];
  for (let index = 0; index < found.length; index += PAGES_IN_STATEMENT) {
    const rows = found
      .slice(index, index + PAGES_IN_STATEMENT)
      .map(({ id, url, rank }) => sql`(${id}, ${url}, ${pathOf(url)}, ${rank})`);
    statements.push(
      sql`insert into page (workspace, id, site, url, path, state, rank, found)
        select ${workspace}, column1, ${site}, column2, column3, 'waiting', cast(column4 as bigint),
          cast(${number} as bigint)
        from (values ${join(rows, ', ')}) as item where true
        on conflict (workspace, site, url)
          do update set found = excluded.found, rank = case
            when page.found = excluded.found and page.rank < excluded.rank then page.rank
            else excluded.rank end`,
    );
  }
  return statements;
}

function keepText(
  workspace: string,
  { site }: Round,
  { id, text, at, usedUntil }: ReadPage,
): Statement[] {
  const one = sql`workspace = ${workspace} and page = ${id}`;
  switch (text) {
    case 'old': {
      return [];
    }
    case 'none': {
      return [sql`delete from page_text where ${one}`];
    }
    default: {
      const row = {
        workspace,
        page: id,
        site,
        url: sql`(select url from page where workspace = ${workspace} and id = ${id})`,
        ...text,
        changed_at: at,
        read_at: at,
        expires_at: usedUntil,
      };
      return [
        // The same text is not learned again, and answers from it still count.
        sql`${insertInto('page_text', row)} on conflict (workspace, page) do update set
          changed_at = case when page_text.hash = excluded.hash then page_text.changed_at
            else excluded.changed_at end,
          title = excluded.title, body = excluded.body, hash = excluded.hash,
          read_at = excluded.read_at, expires_at = excluded.expires_at`,
      ];
    }
  }
}
