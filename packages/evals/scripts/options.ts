// What all commands understand.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { problemsIn } from '../src/problems.ts';
import { TestSite } from '../src/test-site.ts';

export const HOME = path.join(import.meta.dirname, '..');

const Options = z.object({
  set: z.enum(['practice', 'final']),
  run: z.string().regex(/^[\w-]+$/u),
  site: z.array(z.string()).default([]),
  model: z.string(),
  /** The one that checks. Without it, the one that a new site gets. */
  judge: z.string().optional(),
  'max-usd': z.coerce.number().positive(),
  grader: z.array(z.string().regex(/^[\w-]+=./u, 'must be name=command')).default([]),
});
export type Options = z.infer<typeof Options>;

export function readOptions(): Options {
  const several = { type: 'string', multiple: true } as const;
  const { values } = parseArgs({
    options: {
      set: { type: 'string', default: 'practice' },
      run: { type: 'string', default: 'last' },
      site: several,
      model: { type: 'string', default: 'demo' },
      judge: { type: 'string' },
      'max-usd': { type: 'string', default: '0.5' },
      grader: several,
    },
  });
  return Options.parse(values);
}

/** All of them, or only those that are named. */
export async function loadSites({ set, site }: Pick<Options, 'set' | 'site'>): Promise<TestSite[]> {
  const folder = path.join(HOME, 'data', set);
  const names = await readdir(folder);
  const files = names.filter((name) => name.endsWith('.json')).toSorted();
  const sites = await Promise.all(files.map(async (name) => load(path.join(folder, name))));
  const known = new Set(sites.map(({ id }) => id));
  const unknown = site.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new Error(`There is no site ${unknown.join(', ')}. There are: ${[...known].join(', ')}`);
  }
  return sites.filter(({ id }) => site.length === 0 || site.includes(id));
}

async function load(file: string): Promise<TestSite> {
  const read = TestSite.safeParse(JSON.parse(await readFile(file, 'utf8')));
  const problems = read.success ? problemsIn(read.data) : [z.prettifyError(read.error)];
  if (!read.success || problems.length > 0) {
    throw new Error(`${path.basename(file)}:\n${problems.join('\n')}`);
  }
  return read.data;
}

/** Runs a command, and says in one line why it stopped. */
export async function start(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
