import { beforeEach, describe } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { actingTests } from './acting.ts';
import { answerTests } from './answers.ts';
import { chatTests } from './chats.ts';
import { deletedSiteTests } from './deleted-sites.ts';
import type { Current, Databases } from './given.ts';
import { deletionTests, historyTests } from './history.ts';
import { linkTests } from './links.ts';
import { moneyTests } from './money.ts';
import { peopleTests, signInTests } from './people.ts';
import { READING } from './reading.ts';
import { RUNNING } from './running.ts';
import { siteTests } from './sites.ts';
import { textTests } from './texts.ts';
import { aiKeyTests, endedTests, spendingTests, usageTests } from './usage.ts';

const PARTS: Record<string, (current: Current) => void> = {
  sites: siteTests,
  'deleting a site': deletedSiteTests,
  texts: textTests,
  ...READING,
  'changes by staff': actingTests,
  chats: chatTests,
  'deleting a chat': deletionTests,
  history: historyTests,
  answers: answerTests,
  money: moneyTests,
  usage: usageTests,
  'the questions that have ended': endedTests,
  'the spending of a site': spendingTests,
  'AI keys': aiKeyTests,
  people: peopleTests,
  links: linkTests,
  'signing in': signInTests,
  ...RUNNING,
};

/** The tests that every database must pass. `make` gives two empty workspaces in the same database. */
export function databaseContract(name: string, make: () => Promise<Databases>): void {
  describe(name, () => {
    let databases: Databases | null = null;
    beforeEach(async () => {
      databases = await make();
    });

    describe.each(Object.entries(PARTS))('%s', (_, tests) => {
      tests(() => must(databases));
    });
  });
}
