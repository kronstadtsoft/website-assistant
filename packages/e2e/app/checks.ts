// What must be true for every page, whoever opens it and on whatever screen.
import { AxeBuilder } from '@axe-core/playwright';
import { type Page, test } from '@playwright/test';
import { expect } from './test.ts';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** From WCAG 2.2: nobody has to scroll to the side at this width. */
const NARROW = { width: 320, height: 640 };
const WIDE = { width: 1280, height: 800 };

/**
 * Checks the page as it is now: in light and dark, on a wide and a narrow screen. It keeps a picture of each in
 * `dist/results`, for whoever changes how the pages look.
 */
export async function expectGoodPage(page: Page, name: string): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const size of [WIDE, NARROW]) {
      const variant = `${name}, ${colorScheme}, ${size.width}`;
      await page.setViewportSize(size);
      await atRest(page);
      await page.screenshot({ path: test.info().outputPath(`${variant}.png`), fullPage: true });
      expect(await mistakesOn(page), variant).toStrictEqual([]);
      expect(await pixelsTooWide(page), variant).toBe(0);
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize(WIDE);
}

/** Words that still fade in would count as words that nobody can read. */
async function atRest(page: Page): Promise<void> {
  const ended = page.frames().map(async (frame) =>
    frame.evaluate(async () => {
      const moving = document
        .getAnimations()
        .filter(({ effect }) => effect?.getTiming().iterations !== Infinity);
      // One that is taken away before its end is over too.
      await Promise.allSettled(moving.map(async ({ finished }) => finished));
    }),
  );
  await Promise.all(ended);
}

async function mistakesOn(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  return violations.flatMap(({ id, nodes }) =>
    nodes.map(({ html, failureSummary }) => `${id}: ${html}\n${failureSummary}`),
  );
}

async function pixelsTooWide(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}
