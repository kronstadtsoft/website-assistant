// The command that makes an owner, on a database of its own on this computer.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { text } from 'node:stream/consumers';
import { createDatabase, type Sql } from '@website-assistant/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newOwnerLink } from '../scripts/add-owner.ts';
import { applyMigrations, wranglerSql } from '../scripts/wrangler.ts';
import { WORKSPACE } from '../src/platform/settings.ts';

const ANA = { name: "Ana O'Pop; --", email: 'ana@example.com' };
const PANEL = 'https://panel.example.com';

describe(newOwnerLink, () => {
  let folder: string;
  let sql: Sql;

  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'website-assistant-'));
    const place = { kind: 'local', folder } as const;
    await applyMigrations(place);
    sql = wranglerSql(place);
  }, 60_000);

  afterAll(async () => rm(folder, { recursive: true }));

  it('makes an owner and gives their link, with the token where no server sees it', async () => {
    const link = await newOwnerLink(ANA, PANEL, sql);
    expect(link).toMatch(/^https:\/\/panel\.example\.com\/welcome#[\w-]{40,}$/u);
    const { people } = createDatabase(sql, WORKSPACE);
    expect(await people.list()).toMatchObject([
      { name: ANA.name, email: ANA.email, role: 'owner', admitted: false },
    ]);
  }, 30_000);

  it('changes nothing at all when somebody already has the address', async () => {
    const { people, audit } = createDatabase(sql, WORKSPACE);
    const before = [await people.list(), await audit.list(null, 10)];
    await expect(newOwnerLink({ ...ANA, name: 'Another' }, PANEL, sql)).rejects.toThrow('taken');
    expect([await people.list(), await audit.list(null, 10)]).toStrictEqual(before);
  }, 30_000);
});

describe('pnpm add-owner', () => {
  it.each([
    { options: ['--local', '--name', 'Ana', '--email', 'ana'], says: 'Look at --email.' },
    {
      options: ['--installation', 'not-there'],
      says: 'not-there.env. Copy it from where you keep',
    },
    { options: ['--installation', '../x'], says: '"../x" cannot be the name of an installation.' },
  ])('fails with what to do about $options, and prints no link', async ({ options, says }) => {
    const command = path.join(import.meta.dirname, '../scripts/add-owner.ts');
    const running = spawn(process.execPath, [command, ...options]);
    const [output, problem] = await Promise.all([
      text(running.stdout),
      text(running.stderr),
      once(running, 'close'),
    ]);
    expect(running.exitCode).toBe(1);
    expect(output).toBe('');
    expect(problem).toContain(says);
    expect(problem).not.toContain('    at ');
  });
});
