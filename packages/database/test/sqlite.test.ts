import { databaseContract } from '@website-assistant/core/testing';
import { createDatabase } from '../src/index.ts';
import { memoryDatabase } from '../src/testing.ts';

databaseContract('SQLite, as in Cloudflare D1', async () => {
  const db = await memoryDatabase();
  return { main: createDatabase(db, 'main'), other: createDatabase(db, 'other') };
});
