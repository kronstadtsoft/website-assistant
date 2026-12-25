// A website that a site reads, and one round of reading it.
import type { Database } from '../../src/database.ts';
import type { Person } from '../../src/people/roles.ts';
import { must } from '../../src/shared/must.ts';
import { DAY } from '../../src/shared/time.ts';
import { pathIn } from '../../src/website/address.ts';
import type { EndOfRound, PageToRead, ReadPage, Round } from '../../src/website/round-store.ts';
import type { WebsiteSettings } from '../../src/website/settings.ts';
import type { PageInfo } from '../../src/website/website-store.ts';
import { sampleWebsite } from '../samples.ts';
import { ADDRESS } from '../website.ts';
import { actOf, givenSite, NOW, SITE } from './given.ts';

/** A site that reads this website from now on, and its owner. */
export async function givenWebsite(
  database: Database,
  more: Partial<WebsiteSettings> = {},
): Promise<Person> {
  const owner = await givenSite(database);
  await saves(database, owner, 0, more);
  return owner;
}

/** Null for no website any more. */
export async function saves(
  { websites }: Database,
  owner: Person,
  expected: number,
  more: Partial<WebsiteSettings> | null,
): Promise<void> {
  const settings = more && sampleWebsite(more);
  await websites.save(actOf(owner), { site: SITE, expected, settings });
}

export function found(path: string, rank: PageToRead['rank'] = 2): PageToRead {
  const url = new URL(path, ADDRESS).href;
  return { id: `page of ${url}`, url, rank };
}

let runs = 0;

export async function takes({ rounds }: Database, at = NOW): Promise<Round> {
  runs += 1;
  const taken = must(await rounds.take(`run-${runs}`, at, at + 5));
  if (taken === 'busy') {
    throw new Error('another run has it');
  }
  return taken;
}

export type Outcome = Pick<ReadPage, 'state' | 'text'>;

export function textOf(body: string): Outcome {
  return { state: 'read', text: { title: `Despre ${body}`, body, hash: `hash ${body}` } };
}

export const MISSING: Outcome = { state: 'missing', text: 'none' };
export const FAILED: Outcome = { state: 'failed', text: 'old' };

/** The text of a page can be used for so long. */
export const USED_FOR = 30 * DAY;

export function resultOf(id: string, outcome: Outcome, at = NOW): ReadPage {
  return { id, ...outcome, at, usedUntil: at + USED_FOR };
}

export function endOf(more: Partial<EndOfRound> = {}): EndOfRound {
  return { now: NOW, nextAt: NOW + DAY, wentWell: true, skipped: 0, gone: [], ...more };
}

/** A whole round, in which these pages of the website are read and give this. */
export async function readsAll(
  database: Database,
  outcomes: Record<string, Outcome>,
  end: Partial<EndOfRound> = {},
): Promise<void> {
  const { rounds } = database;
  const { now: at = NOW } = end;
  const round = await takes(database, at);
  const pages = Object.entries(outcomes).map(([path, outcome]) => ({ ...found(path), outcome }));
  await rounds.begin(round, { found: pages, list: 'whole' });
  for (const { id, outcome } of pages) {
    await rounds.save(round, resultOf(id, outcome, at), { found: [], outdated: [] });
  }
  await rounds.end(round, endOf({ nextAt: at + DAY, ...end }));
}

/** Its pages by their paths. */
export async function pagesOf(
  { websites }: Database,
  now = NOW,
): Promise<Record<string, PageInfo>> {
  const pages = await websites.pages(SITE, now);
  return Object.fromEntries(pages.map((page) => [pathIn(page.url), page]));
}

/** What came of each page. */
export async function statesOf(database: Database, now = NOW): Promise<Record<string, string>> {
  const pages = await pagesOf(database, now);
  return Object.fromEntries(Object.entries(pages).map(([path, { state }]) => [path, state]));
}
