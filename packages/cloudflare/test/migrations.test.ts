import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS, migrationFiles } from '../scripts/migrations.ts';

describe('migration files', () => {
  it('are the steps of the code. This writes them: pnpm --filter @website-assistant/cloudflare migrations', async () => {
    const names = await readdir(MIGRATIONS);
    const written = await Promise.all(
      // Every system lists a folder in its own order.
      names.toSorted().map(async (name) => ({
        name,
        text: await readFile(path.join(MIGRATIONS, name), 'utf8'),
      })),
    );
    expect(written).toStrictEqual(migrationFiles());
  });
});
