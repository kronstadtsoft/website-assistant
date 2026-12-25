// One run: a file with all that came out of it, and with what was measured. The next command goes on from there.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { Asked, Checked, Failed } from '../src/ask.ts';
import { GradesOf } from '../src/grade.ts';
import type { TestSite } from '../src/test-site.ts';
import { HOME, type Options } from './options.ts';

const Measured = z.strictObject({ writer: z.string(), judge: z.string(), prompt: z.string() });
type Measured = z.infer<typeof Measured>;

const Found = z.strictObject({
  measured: Measured,
  /** What each site looked like, as a hash. */
  sites: z.record(z.string(), z.string()),
  /** In billionths of a USD. */
  spent: z.number().int().nonnegative(),
  asked: z.array(Asked),
  /** What the provider did not answer, until it was asked again. */
  failed: z.array(Failed).default([]),
  checked: z.array(Checked),
  /** By the name of the grader. */
  grades: z.record(z.string(), GradesOf),
});
type Found = z.infer<typeof Found>;

export interface Run {
  found: Found;
  save: () => Promise<void>;
}

export function fileOf({ run, set }: Options): string {
  return path.join(HOME, 'results', `${run}.${set}.json`);
}

/** To ask more. The answers of two models, two prompts or two forms of a site are never mixed in one run. */
export async function beginRun(file: string, sites: TestSite[], measured: Measured): Promise<Run> {
  const found = (await read(file)) ?? {
    measured,
    sites: {},
    spent: 0,
    asked: [],
    failed: [],
    checked: [],
    grades: {},
  };
  if (JSON.stringify(found.measured) !== JSON.stringify(measured)) {
    throw new Error(
      `This run measures ${JSON.stringify(found.measured)}. Give the new one a name.`,
    );
  }
  for (const site of sites) {
    found.sites[site.id] ??= hashOf(site);
  }
  return runOf(file, found, sites);
}

/** To grade or report what was asked. */
export async function openRun(file: string, sites: TestSite[]): Promise<Run> {
  const found = await read(file);
  if (!found) {
    throw new Error(`There is no ${path.basename(file)}. Ask first.`);
  }
  return runOf(file, found, sites);
}

function runOf(file: string, found: Found, sites: TestSite[]): Run {
  const changed = sites.filter((site) => found.sites[site.id] !== hashOf(site));
  if (changed.length > 0) {
    const names = changed.map(({ id }) => id).join(', ');
    throw new Error(`This run did not ask on ${names}, or the site has changed since.`);
  }

  async function writeAfter(earlier: Promise<void>): Promise<void> {
    // Also after one that failed: this one writes all of it again.
    await Promise.allSettled([earlier]);
    await mkdir(path.dirname(file), { recursive: true });
    // An interrupted command leaves the old file, and not half of a new one.
    await writeFile(`${file}.new`, `${JSON.stringify(found, null, 1)}\n`);
    await rename(`${file}.new`, file);
  }
  let last = Promise.resolve();
  return {
    found,
    async save() {
      last = writeAfter(last);
      await last;
    },
  };
}

function hashOf(site: TestSite): string {
  return createHash('sha256').update(JSON.stringify(site)).digest('hex');
}

async function read(file: string): Promise<Found | null> {
  try {
    return Found.parse(JSON.parse(await readFile(file, 'utf8')));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}
