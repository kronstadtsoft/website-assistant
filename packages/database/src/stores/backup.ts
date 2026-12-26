import type { Act, BackupStore, LostDay, Piece } from '@website-assistant/core';
import { z } from 'zod';
import { refuseUnless } from '../guard.ts';
import { NEWEST } from '../migrations/steps.ts';
import type { Row } from '../row.ts';
import { all, insertWhen, list, raw, type Sql, type Statement, sql, write } from '../sql.ts';
import { acting, actingDuringRestore } from './act.ts';
import { endJob, jobIsThere, newJob, saveJob, stillAt } from './jobs.ts';
import { inMonthOf } from './month.ts';
import { siteIsThere } from './site-rows.ts';
import { TABLES, type Table, type Values } from './tables.ts';

/** Small enough for the memory of a Worker, also when every row holds a long text. */
const ROWS = 50;

/** After which row to go on. */
const Place = z.strictObject({
  table: z.string(),
  key: z.array(z.union([z.string(), z.number()])),
});

export function createBackupStore(db: Sql, workspace: string): BackupStore {
  const noJob = [
    refuseUnless(sql`not ${jobIsThere(workspace, 'restore')}`, 'restoring'),
    refuseUnless(sql`not ${jobIsThere(workspace, 'backup')}`, 'taken'),
  ];

  return {
    format: NEWEST,

    async begin(by, job) {
      const asked = by ? acting(workspace, by, { action: 'backup.requested' }) : [];
      await write(db, ...asked, ...noJob, newJob(workspace, { ...job, name: 'backup' }));
    },

    async read(after) {
      const place = after === null ? null : Place.parse(JSON.parse(after));
      const index = place ? TABLES.findIndex(({ name }) => name === place.table) : 0;
      const table = tableAt(index);
      const rows = await all(db, rowsAfter(workspace, table, place?.key ?? []));
      const values = rows.map((row): Values => valuesOf(row, table));
      const last = values.length === rowsOf(table) ? values.at(-1) : undefined;
      const following = TABLES[index + 1];
      const next = last
        ? { table: table.name, key: table.key.map((column) => last[column]) }
        : following && { table: following.name, key: [] };
      return {
        piece: { table: table.name, rows: values },
        next: next ? JSON.stringify(next) : null,
      };
    },

    async beginRestore(act, job) {
      await write(
        db,
        ...acting(workspace, act, { action: 'restore.started' }),
        ...noJob,
        ...['site', 'deleted_site', 'conversation'].map((table) =>
          refuseUnless(
            sql`not exists (select 1 from ${raw(table)} where workspace = ${workspace})`,
            'taken',
          ),
        ),
        newJob(workspace, { ...job, name: 'restore' }),
      );
    },

    async load(run, { piece, state }, but) {
      const table = tableAt(TABLES.findIndex(({ name }) => name === piece.table));
      const rows = piece.rows.filter((row) => table.isWanted?.(row, but) ?? true);
      await write(
        db,
        stillAt(workspace, run),
        ...rows.map((row) => insertRow(workspace, table, row)),
        saveJob(workspace, state),
      );
    },

    async endRestore(run, lost) {
      const counted = lost.flatMap((day) => spendRestOf(workspace, day));
      const settled = TABLES.filter(({ isShared }) => isShared).map(
        ({ name }) => sql`update ${raw(name)} set restored = 0
          where workspace = ${workspace} and restored = 1`,
      );
      await write(db, stillAt(workspace, run), ...counted, ...settled, endJob(workspace));
    },

    giveUp: async (act, job) => giveUp(db, workspace, { act, job }),
  };
}

/** The day gets what its caps leave, of itself and of its month. */
function spendRestOf(workspace: string, { site, day, caps }: LostDay): Statement[] {
  const ofSite = sql`workspace = ${workspace} and site = ${site}`;
  const inMonth = sql`select sum(nano_usd) from spending where ${ofSite} and ${inMonthOf(day)}`;
  const leftOfMonth = sql`${caps.month} - (${inMonth})`;
  const row = { workspace, site, day, nano_usd: 0 };
  return [
    sql`${insertWhen(siteIsThere(workspace, site), 'spending', row)} on conflict do nothing`,
    sql`update spending
      set nano_usd = cast(case
        when ${caps.day} - nano_usd < ${leftOfMonth} then ${caps.day}
        else nano_usd + ${leftOfMonth} end as bigint)
      where ${ofSite} and day = ${day} and nano_usd < ${caps.day} and ${leftOfMonth} > 0`,
  ];
}

function tableAt(index: number): Table {
  const table = TABLES[index];
  if (!table) {
    throw new Error('this version does not know a table of the backup');
  }
  return table;
}

function rowsAfter(workspace: string, table: Table, key: (string | number)[]): Statement {
  const columns = raw([...table.text, ...table.number].join(', '));
  const keys = raw(table.key.join(', '));
  const after = key.length === 0 ? sql`` : sql`and (${keys}) > (${list(key)})`;
  return sql`select ${columns} from ${raw(table.name)} where workspace = ${workspace} ${after}
    order by ${keys} limit ${rowsOf(table)}`;
}

function rowsOf({ rows = ROWS }: Table): number {
  return rows;
}

function valuesOf(row: Row, { text, number }: Table): Values {
  return Object.fromEntries<Values[string]>([
    ...text.map((column) => [column, row.textOrNull(column)] as const),
    ...number.map((column) => [column, row.numberOrNull(column)] as const),
  ]);
}

/** Without the row that it belongs to, such as the chat of a question, the row is left out. */
function insertRow(workspace: string, table: Table, row: Piece['rows'][number]): Statement {
  const known = new Set([...table.text, ...table.number]);
  if (Object.keys(row).some((column) => !known.has(column))) {
    throw new Error('this version does not know a column of the backup');
  }
  const values = { workspace, ...(table.restored?.(row) ?? row) };
  const there = table.parent ? parentIsThere(workspace, table.parent, row) : sql`1 = 1`;
  return sql`${insertWhen(there, table.name, values)} on conflict do nothing`;
}

function parentIsThere(
  workspace: string,
  { table, column, knows }: NonNullable<Table['parent']>,
  row: Values,
): Statement {
  const isKnown = knows ? sql`${raw(knows)} >= ${row['number']}` : sql`1 = 1`;
  return sql`exists (
    select 1 from ${raw(table)}
    where workspace = ${workspace} and id = ${row[column]} and ${isKnown}
  )`;
}

async function giveUp(
  db: Sql,
  workspace: string,
  { act, job }: { act: Act; job: string },
): Promise<void> {
  const restore = sql`select 1 from job where workspace = ${workspace} and id = ${job}`;
  await write(
    db,
    ...actingDuringRestore(workspace, act, { action: 'restore.stopped' }),
    refuseUnless(sql`exists (${restore} and name = 'restore')`, 'not found'),
    // What refers to others goes first. Without a site and a chat there was nothing in the tables that are not shared.
    ...TABLES.toReversed().map(({ name, isShared }) => {
      const rows = sql`delete from ${raw(name)} where workspace = ${workspace}`;
      return isShared ? sql`${rows} and restored = 1` : rows;
    }),
    endJob(workspace),
  );
}
