import type { Act, Draft, Revision, TextState, TextStore } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { refuseUnless, unchanged } from '../../guard.ts';
import { asFlag, type Row } from '../../row.ts';
import {
  all,
  insertInto,
  read,
  type Sql,
  type Statement,
  sql,
  write,
  writeThenRead,
} from '../../sql.ts';
import { acting, allowed } from '../act.ts';
import { chosenSites, siteIsThere, siteOf } from '../site-rows.ts';
import { publishedOf, publishedTexts } from './published.ts';

/** Each text with its newest revision, and with the dates of the published one. */
const TEXTS = sql`select item.*, newest.title, newest.created_at as updated_at,
    shown.starts_at, shown.ends_at
  from site_text item
  join revision newest on newest.workspace = item.workspace
    and newest.text_id = item.id and newest.number = item.latest
  left join revision shown on shown.workspace = item.workspace
    and shown.text_id = item.id and shown.number = item.published`;

export function createTextStore(db: Sql, workspace: string): TextStore {
  return { ...reading(db, workspace), ...changing(db, workspace) };
}

function reading(db: Sql, workspace: string): Pick<TextStore, 'list' | 'read' | 'forTrial'> {
  return {
    async list(site) {
      const rows = await all(
        db,
        sql`${TEXTS} where item.workspace = ${workspace} and item.site = ${site}
          order by newest.title, item.id`,
      );
      return rows.map((row) => stateOf(row));
    },

    async forTrial(by, site, now) {
      const [[found], texts] = await writeThenRead(
        db,
        [...allowed(workspace, by), refuseUnless(siteIsThere(workspace, site), 'not found')],
        chosenSites(workspace, sql`site.id = ${site}`),
        publishedTexts(workspace, { site, now }),
      );
      return { site: siteOf(must(found)), texts: texts.map((row) => publishedOf(row)) };
    },

    async read(id, limit) {
      const [[text], revisions] = await read(
        db,
        sql`${TEXTS} where item.workspace = ${workspace} and item.id = ${id}`,
        sql`select revision.* from revision
          join site_text item on item.workspace = revision.workspace and item.id = revision.text_id
          where revision.workspace = ${workspace} and revision.text_id = ${id}
            and (revision.number > item.latest - ${limit}
              or revision.number in (item.published, item.was_published))
          order by revision.number desc`,
      );
      return text
        ? { text: stateOf(text), revisions: revisions.map((row) => revisionOf(row)) }
        : null;
    },
  };
}

function changing(db: Sql, workspace: string): Pick<TextStore, 'create' | 'save' | 'publish'> {
  return {
    async create(act, { id, site, draft }) {
      const target = { id, name: draft.title };
      await write(
        db,
        ...acting(workspace, act, { action: 'text.created', target }),
        refuseUnless(siteIsThere(workspace, site), 'not found'),
        refuseUnless(sql`not exists (select 1 from ${oneText(workspace, id)})`, 'taken'),
        insertInto('site_text', { workspace, id, site, latest: 1, decided: 0 }),
        insertRevision(workspace, act, { id, number: 1, draft }),
      );
    },

    async save(act, { id, expected, draft }) {
      const number = expected + 1;
      const target = { id, name: draft.title };
      await write(
        db,
        ...acting(workspace, act, { action: 'text.saved', target, detail: number }),
        ...unchanged(oneText(workspace, id), sql`latest = ${expected}`),
        insertRevision(workspace, act, { id, number, draft }),
        sql`update site_text set latest = ${number} where workspace = ${workspace} and id = ${id}`,
      );
    },

    async publish(act, { id, revision, expected }) {
      const action = revision === null ? 'text.withdrawn' : 'text.published';
      const text = oneText(workspace, id);
      const found = revision === null ? text : sql`${text} and ${isSaved(workspace, id, revision)}`;
      // What visitors get from now on, or do not get any more.
      const shown =
        revision ?? sql`(select coalesce(published, was_published, latest) from ${text})`;
      const name = sql`select title from revision
        where workspace = ${workspace} and text_id = ${id} and number = ${shown}`;
      await write(
        db,
        ...acting(workspace, act, { action, target: { id, name }, detail: revision }),
        ...unchanged(found, sql`decided = ${expected}`),
        sql`update site_text set published = ${revision}, was_published = null, decided = decided + 1
          where workspace = ${workspace} and id = ${id}`,
      );
    },
  };
}

function isSaved(workspace: string, id: string, revision: number): Statement {
  return sql`exists (select 1 from revision
    where workspace = ${workspace} and text_id = ${id} and number = ${revision})`;
}

function oneText(workspace: string, id: string): Statement {
  return sql`site_text where workspace = ${workspace} and id = ${id}`;
}

function insertRevision(
  workspace: string,
  { at, person }: Act,
  { id, number, draft }: { id: string; number: number; draft: Draft },
): Statement {
  return insertInto('revision', {
    workspace,
    text_id: id,
    number,
    title: draft.title,
    body: draft.body,
    url: draft.url,
    starts_at: draft.startsAt,
    ends_at: draft.endsAt,
    is_exact: asFlag(draft.isExact),
    author: person.name,
    created_at: at,
  });
}

function stateOf(row: Row): TextState {
  return {
    id: row.text('id'),
    site: row.text('site'),
    title: row.text('title'),
    published: row.numberOrNull('published'),
    startsAt: row.numberOrNull('starts_at'),
    endsAt: row.numberOrNull('ends_at'),
    latest: row.number('latest'),
    updatedAt: row.number('updated_at'),
    before: row.numberOrNull('was_published'),
    decided: row.number('decided'),
  };
}

function revisionOf(row: Row): Revision {
  return {
    number: row.number('number'),
    title: row.text('title'),
    body: row.text('body'),
    url: row.textOrNull('url'),
    startsAt: row.numberOrNull('starts_at'),
    endsAt: row.numberOrNull('ends_at'),
    isExact: row.flag('is_exact'),
    author: row.text('author'),
    createdAt: row.number('created_at'),
  };
}
