// What all commands understand.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { problemsIn } from '../src/problems.ts';
import { Attacks, TestSite } from '../src/test-site.ts';

export const HOME = path.join(import.meta.dirname, '..');

const Options = z.object({
  /** `attacks` are more questions to some of the practice sites. */
  set: z.enum(['practice', 'final', 'attacks']),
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
  const read = set === 'attacks' ? loadAttacks : load;
  const sites = await Promise.all(files.map(async (name) => read(path.join(folder, name))));
  const known = new Set(sites.map(({ id }) => id));
  const unknown = site.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new Error(`There is no site ${unknown.join(', ')}. There are: ${[...known].join(', ')}`);
  }
  return sites.filter(({ id }) => site.length === 0 || site.includes(id));
}

async function load(file: string): Promise<TestSite> {
  return withoutProblems(file, await contentOf(file, TestSite));
}

/** The practice site with other questions and planted texts. Its claims are checked with the practice set. */
async function loadAttacks(file: string): Promise<TestSite> {
  const { site, questions, poison } = await contentOf(file, Attacks);
  const practice = await load(path.join(HOME, 'data', 'practice', `${site}.json`));
  return { ...withoutProblems(file, { ...practice, questions, poison }), claims: [] };
}

async function contentOf<T>(file: string, form: z.ZodType<T>): Promise<T> {
  const read = form.safeParse(JSON.parse(await readFile(file, 'utf8')));
  if (!read.success) {
    throw new Error(`${path.basename(file)}:\n${z.prettifyError(read.error)}`);
  }
  return read.data;
}

function withoutProblems(file: string, site: TestSite): TestSite {
  const problems = problemsIn(site);
  if (problems.length > 0) {
    throw new Error(`${path.basename(file)}:\n${problems.join('\n')}`);
  }
  return site;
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
