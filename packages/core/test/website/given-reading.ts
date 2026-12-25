// The website of the shop, and the timer that reads it.
import { MINUTE } from '../../src/shared/time.ts';
import type { PageRead } from '../../src/website/web-reader.ts';
import { statesOf } from '../../testing/contract/given-website.ts';
import {
  ADDRESS,
  pageOf,
  sampleWebsite,
  type TestWebsite,
  testWebsite,
} from '../../testing/index.ts';
import { openShop, type Shop, SITE } from '../../testing/shop/shop.ts';

export const MENU = `${ADDRESS}meniu`;

export interface Reading {
  shop: Shop;
  reader: TestWebsite;
  /** One run of the timer. */
  run: () => Promise<void>;
  /** Runs of the timer until the round is over. */
  runAll: () => Promise<void>;
  /** What came of each page, by its path. */
  states: () => Promise<Record<string, string>>;
}

/** The shop has these pages on its website. */
export async function reading(pages: Record<string, PageRead>): Promise<Reading> {
  const reader = testWebsite(pages);
  const shop = (await openShop()).with({ reader });
  await shop.staff.website.save(SITE, 0, sampleWebsite());
  const run: Reading['run'] = async () => shop.office.chores.run('read websites');
  return {
    shop,
    reader,
    run,
    async runAll() {
      for (let runs = 0; runs < 60; runs += 1) {
        const { beganAt } = await shop.staff.website.read(SITE);
        if (runs > 0 && beganAt === null) {
          return;
        }
        shop.parts.clock.at += MINUTE;
        await run();
      }
    },
    states: async () => statesOf(shop.parts.database),
  };
}

/** A start page that leads to so many others. */
export function manyPages(count: number): Record<string, PageRead> {
  const urls = Array.from({ length: count }, (_, index) => `${ADDRESS}p${index}`);
  return {
    [ADDRESS]: pageOf('acasă', ...urls),
    ...Object.fromEntries(urls.map((url) => [url, pageOf(url)])),
  };
}
