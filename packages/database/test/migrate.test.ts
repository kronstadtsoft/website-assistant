import { describe, expect, it } from 'vitest';
import { migrate, stepsFor } from '../src/index.ts';
import { raw, write } from '../src/sql.ts';
import { memory } from '../src/testing.ts';

const ALL = stepsFor('sqlite').length;

describe(migrate, () => {
  it('makes every step once', async () => {
    const db = memory();
    expect(await migrate(db)).toBe(ALL);
    expect(await migrate(db)).toBe(0);
  });

  it('lets another program make the same steps at the same time', async () => {
    const db = memory();
    const counts = await Promise.all([migrate(db), migrate(db), migrate(db)]);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(ALL);
  });

  it('says what went wrong when nobody could make a step', async () => {
    const db = memory();
    await write(db, raw('create table site (something integer)'));
    await expect(migrate(db)).rejects.toThrow('already exists');
  });
});
