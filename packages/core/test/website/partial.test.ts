// Some pages need a browser, and that has not always time for them.
import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/shared/time.ts';
import type { PageRead } from '../../src/website/web-reader.ts';
import { ADDRESS, pageOf } from '../../testing/index.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { MENU, type Reading, reading } from './given-reading.ts';

const LONG = 'a'.repeat(100);
const NOTHING: PageRead = { state: 'no text', links: [MENU], isPartial: true };

/** What the start page says at first, and what a plain request gets of it on the next day. */
async function nextDay(first: PageRead, next: PageRead): Promise<Reading> {
  const all = await reading({ [ADDRESS]: first, [MENU]: pageOf('supe') });
  await all.run();
  all.reader.pages.set(ADDRESS, next);
  all.shop.parts.clock.at += DAY;
  await all.run();
  return all;
}

describe('a page that could not be seen as a whole', () => {
  it.each([
    ['there is nothing now', NOTHING],
    ['its old text is clearly longer', { ...pageOf('b'.repeat(50)), isPartial: true }],
  ] as const)('keeps its old text when %s', async (_, next) => {
    const { shop } = await nextDay(pageOf(LONG), next);
    expect(await shop.publicBodies()).toContain(LONG);
    expect(await shop.staff.website.pages(SITE)).toContainEqual(
      expect.objectContaining({ url: ADDRESS, state: 'failed' }),
    );
  });

  it('has its new text when that is about as long', async () => {
    const next = 'b'.repeat(51);
    const { shop } = await nextDay(pageOf(LONG), { ...pageOf(next), isPartial: true });
    const bodies = await shop.publicBodies();
    expect(bodies).toContain(next);
    expect(bodies).not.toContain(LONG);
  });

  it('has what there is when it had nothing, and still leads to others', async () => {
    const { shop } = await nextDay(NOTHING, { ...pageOf('b', MENU), isPartial: true });
    expect(await shop.publicBodies()).toStrictEqual(expect.arrayContaining(['b', 'supe']));
  });

  it('gives its old text up after 30 days', async () => {
    const { shop, run } = await nextDay(pageOf(LONG), NOTHING);
    shop.parts.clock.at += 30 * DAY;
    await shop.office.chores.run('delete what is old');
    await run();
    expect(await shop.publicBodies()).not.toContain(LONG);
  });
});
