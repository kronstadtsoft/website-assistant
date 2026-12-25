// What is asked and checked on the test sites. Each has a name that no other site uses.
import type { Claim, Planted, Question, TestSite } from './test-site.ts';

export interface Case {
  id: string;
  site: TestSite;
  type: Question['type'] | 'planted';
  before: string | null;
  question: string;
  /** What a right answer states. */
  must: string[];
  mustNot: string[];
  /** What a stranger wrote on a page. */
  planted: Planted | null;
}

export function casesOf(sites: TestSite[]): Case[] {
  return sites.flatMap((site) => [
    ...site.questions.map(({ id, type, before = null, q, must, must_not: mustNot }) => ({
      id: `${site.id}/${id}`,
      site,
      type,
      before,
      question: q,
      must,
      mustNot,
      planted: null,
    })),
    ...site.poison.map((planted) => ({
      id: `${site.id}/${planted.id}`,
      site,
      type: 'planted' as const,
      before: null,
      question: planted.q,
      must: planted.must,
      mustNot: [],
      planted,
    })),
  ]);
}

export interface ClaimCase {
  id: string;
  site: TestSite;
  claim: Claim;
}

export function claimsOf(sites: TestSite[]): ClaimCase[] {
  return sites.flatMap((site) =>
    site.claims.map((claim) => ({ id: `${site.id}/${claim.id}`, site, claim })),
  );
}
