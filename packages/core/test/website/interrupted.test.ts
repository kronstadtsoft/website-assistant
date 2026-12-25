import { describe, expect, it, vi } from 'vitest';
import { MINUTE } from '../../src/shared/time.ts';
import { ADDRESS, pageOf } from '../../testing/index.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { MENU, type Reading, reading } from './given-reading.ts';

const CONTACT = `${ADDRESS}contact`;

/** So many runs, each after the time of the one before it. */
async function runTimes({ shop, run }: Reading, times: number): Promise<void> {
  for (let runs = 0; runs < times; runs += 1) {
    await Promise.allSettled([run()]);
    shop.parts.clock.at += 5 * MINUTE;
  }
}

/** Runs break off when they read this page, as when it takes all the memory. */
function breaksOffAt({ reader }: Reading, bad: string): void {
  const visit = reader.visit();
  vi.spyOn(reader, 'visit').mockReturnValue({
    ...visit,
    read: async (url, isStart) => {
      if (url === bad) {
        throw new Error('too much memory');
      }
      return visit.read(url, isStart);
    },
  });
}

describe('a run that breaks off', () => {
  it('on a page twice gives it up, and the others are read', async () => {
    const all = await reading({ [ADDRESS]: pageOf('acasă') });
    all.reader.listed = { pages: [MENU], isWhole: true };
    all.reader.pages.set(MENU, pageOf('pizza'));
    breaksOffAt(all, ADDRESS);
    await runTimes(all, 3);
    expect(await all.states()).toStrictEqual({ '/': 'failed', '/meniu': 'read' });
  });

  it('on a page takes no other one with it', async () => {
    const all = await reading({
      [ADDRESS]: pageOf('acasă', MENU, CONTACT),
      [CONTACT]: pageOf('telefon'),
    });
    breaksOffAt(all, MENU);
    await runTimes(all, 4);
    expect(await all.states()).toStrictEqual({
      '/': 'read',
      '/contact': 'read',
      '/meniu': 'failed',
    });
    expect(await all.shop.staff.website.read(SITE)).toMatchObject({ beganAt: null, skipped: 0 });
  });

  it('while it looks for the list of the website does not stop the reading for ever', async () => {
    const all = await reading({ [ADDRESS]: pageOf('acasă', MENU), [MENU]: pageOf('pizza') });
    const listed = vi.fn<() => Promise<never>>().mockRejectedValue(new Error('too much memory'));
    vi.spyOn(all.reader, 'visit').mockReturnValue({ ...all.reader.visit(), listed });
    await runTimes(all, 3);
    expect(listed).toHaveBeenCalledTimes(2);
    expect(await all.states()).toStrictEqual({ '/': 'read', '/meniu': 'read' });
  });

  it('while it looks for the list of the website once loses nothing of it', async () => {
    const all = await reading({ [ADDRESS]: pageOf('acasă'), [MENU]: pageOf('pizza') });
    all.reader.listed = { pages: [MENU], isWhole: true };
    vi.spyOn(all.reader, 'visit').mockReturnValueOnce({
      ...all.reader.visit(),
      listed: async () => {
        throw new Error('too slow');
      },
    });
    await runTimes(all, 2);
    expect(await all.states()).toStrictEqual({ '/': 'read', '/meniu': 'read' });
  });
});
