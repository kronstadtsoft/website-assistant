// Writes the files that Wrangler applies to D1. They come from the same steps that PostgreSQL uses.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { stepsFor } from '@website-assistant/database';

export const MIGRATIONS = path.join(import.meta.dirname, '../migrations');
const NUMBER_DIGITS = 4;

export interface MigrationFile {
  /** Such as 0001.sql. */
  name: string;
  text: string;
}

export function migrationFiles(): MigrationFile[] {
  return stepsFor('sqlite').map((statements, index) => ({
    name: `${String(index + 1).padStart(NUMBER_DIGITS, '0')}.sql`,
    text: `${statements.join(';\n')};\n`,
  }));
}

/** Whatever else is in the folder goes, because Wrangler would apply it too. */
export async function writeMigrations(): Promise<void> {
  await rm(MIGRATIONS, { recursive: true, force: true });
  await mkdir(MIGRATIONS);
  for (const { name, text } of migrationFiles()) {
    await writeFile(path.join(MIGRATIONS, name), text);
  }
}

if (import.meta.main) {
  await writeMigrations();
}
