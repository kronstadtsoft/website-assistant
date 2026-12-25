import { describe, expect, it } from 'vitest';
import { askWorker } from '../testing/alone.ts';

describe('the app of a Worker', () => {
  it('is made once for its settings, and again when they change or are repaired', async () => {
    // The database has no tables, so the trace about the missing setting is lost, and that harms nobody.
    const DB = { binding: 'DB', database_name: 'empty', database_id: 'local' };
    expect(await askWorker('serve', { d1_databases: [DB] })).toStrictEqual([
      'one, app 1',
      'one, app 1',
      '{"error":"unavailable"}',
      'two, app 2',
    ]);
  });
});
