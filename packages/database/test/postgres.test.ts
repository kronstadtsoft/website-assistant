// PGlite is PostgreSQL inside this process, with one connection.
// PG_URL names a real server, because only that shows what many connections at once do. CI always sets it.
import process from 'node:process';
import { PGlite } from '@electric-sql/pglite';
import { type Databases, databaseContract } from '@website-assistant/core/testing';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe } from 'vitest';
import { createDatabase, migrate, type PgLike, postgres, type Sql } from '../src/index.ts';
import { oneConnection } from '../src/testing.ts';

/** Ours alone, so that a test never empties the tables of somebody else on the same server. */
const SCHEMA = 'website_assistant_test';

async function newSchema(connection: PgLike, db: Sql): Promise<void> {
  await connection.query(`drop schema if exists ${SCHEMA} cascade`);
  await connection.query(`create schema ${SCHEMA}`);
  await migrate(db);
}

/** Much faster than new tables for every test. */
async function emptyDatabases(connection: PgLike, db: Sql): Promise<Databases> {
  const { rows } = await connection.query(
    `select string_agg(quote_ident(tablename), ', ') as tables from pg_tables
      where schemaname = '${SCHEMA}' and tablename <> 'migration'`,
  );
  await connection.query(`truncate ${String(rows[0]?.['tables'])}`);
  return { main: createDatabase(db, 'main'), other: createDatabase(db, 'other') };
}

describe('one connection', () => {
  const pglite = new PGlite();
  const db = oneConnection(pglite);

  beforeAll(async () => {
    await pglite.query(`set search_path to ${SCHEMA}`);
    await newSchema(pglite, db);
  });

  databaseContract('PostgreSQL', async () => emptyDatabases(pglite, db));
});

const url = process.env['PG_URL'];

describe.skipIf(url === undefined)('20 connections', () => {
  const pool = new Pool({
    connectionString: url,
    max: 20,
    options: `-c search_path=${SCHEMA}`,
  });
  afterAll(async () => pool.end());
  const db = postgres(async (work) => {
    const client = await pool.connect();
    try {
      return await work(client);
    } finally {
      client.release();
    }
  });

  beforeAll(async () => newSchema(pool, db));

  databaseContract('PostgreSQL server', async () => emptyDatabases(pool, db));
});
