import type { WebsiteState, WholePage } from '@website-assistant/core';
import { sampleWebsite } from '@website-assistant/core/testing';
import { describe, expect, it } from 'vitest';
import { day } from '../src/messages/format.ts';
import { words } from '../src/messages/messages.ts';
import { drawn, GONE } from './drawn.tsx';

const { website } = words;
const LIST = '/sites/shop/website';
const MENU = `${LIST}/menu`;
const [YESTERDAY, TODAY] = [Date.UTC(2027, 0, 1, 9), Date.UTC(2027, 0, 2, 9)];

const settings = sampleWebsite({ address: 'https://example.com/', leaveOut: ['/blog/*'] });
const STATE: WebsiteState = {
  settings,
  saved: 1,
  isAtWork: false,
  nextAt: TODAY,
  beganAt: null,
  workedAt: null,
  readAt: YESTERDAY,
  failingSince: null,
  skipped: 0,
  isUsed: true,
};
const PAGE: WholePage = {
  id: 'menu',
  site: 'shop',
  url: 'https://example.com/meniu',
  state: 'read',
  title: 'Meniu',
  body: 'Pizza',
  readAt: TODAY,
  changedAt: YESTERDAY,
};

/** The page of the menu, as the website is now and as the page was when it was loaded. */
async function menuWith(
  state: Partial<WebsiteState>,
  page: (Partial<WholePage> & { saved?: number }) | Error = {},
): Promise<{ text: string; buttons: string[] }> {
  const now = { ...STATE, ...state };
  const answer = page instanceof Error ? page : { ...PAGE, saved: now.saved, ...page };
  const key = ['website', 'shop', 'page', 'menu', now.saved, now.workedAt];
  return drawn(MENU, [['website', 'shop', 'state'], now], [key, answer]);
}

describe('one page of the website', () => {
  it('says when it was read, and that its last text is still used', async () => {
    const { text, buttons } = await menuWith({}, { state: 'failed' });
    expect(text).toContain(`${website.states.read} ${website.states.failed}`);
    expect(text).toContain(`${website.readAt(day(TODAY))}. ${website.changedAt(day(YESTERDAY))}`);
    expect(buttons).toStrictEqual([website.takeOut]);
  });

  it('names the rule that keeps it away', async () => {
    const leaveOut = ['/meniu'];
    const { text, buttons } = await menuWith(
      { settings: { ...settings, leaveOut } },
      { state: 'left out', title: null, body: null },
    );
    expect(text).toContain(website.leftOutBy(leaveOut));
    expect(buttons).toStrictEqual([website.takeBack]);
  });

  it('can be given back as soon as it was taken away, and says nothing old until its new state is here', async () => {
    const { text, buttons } = await menuWith(
      { settings: { ...settings, leaveOut: ['/meniu'] }, saved: 2 },
      { saved: 1 },
    );
    expect(buttons).toStrictEqual([website.takeBack]);
    expect(text).toContain(`Meniu\n`);
    expect(text).toContain(words.general.loading);
    expect(text).not.toContain(website.states.read);
    expect(text).not.toContain('Pizza');
  });

  it('is no business of the rules when it is of an earlier address', async () => {
    const { text, buttons } = await menuWith(
      { settings: { ...settings, address: 'https://new.example.com/', leaveOut: ['/meniu'] } },
      { state: 'left out' },
    );
    expect(text).toContain(website.explained['left out']);
    expect(buttons).toStrictEqual([]);
  });

  it('has a name and a way back also when it is gone', async () => {
    const { text, buttons } = await menuWith({}, GONE);
    expect(text).toMatch(new RegExp(`^${website.page}\n`, 'u'));
    expect(text).toContain(words.refused['not found']);
    expect(text).toContain(website.all);
    expect(buttons).toStrictEqual([]);
  });
});

describe('the website of a site', () => {
  const state = ['website', 'shop', 'state'];

  it('says what is wrong with the reading, and what is used until it works again', async () => {
    const failing = { ...STATE, failingSince: YESTERDAY, skipped: 21 };
    const { text, buttons } = await drawn(LIST, [state, failing]);
    expect(text).toContain(`${website.failingSince(day(YESTERDAY))} ${website.stillUsed}`);
    expect(text).toContain('At least 21 pages were not read.');
    expect(buttons).toStrictEqual([website.readNow, website.change]);
  });

  it('says nothing about pages that were left out when there are none', async () => {
    const { text } = await drawn(LIST, [state, STATE]);
    expect(text).toContain(website.last(day(YESTERDAY), day(TODAY)));
    expect(text).not.toContain('At least');
  });

  it('cannot be changed by whoever may not see it any more', async () => {
    const { text, buttons } = await drawn(LIST, [state, GONE]);
    expect(text).toContain(words.refused['not found']);
    expect(buttons).toStrictEqual([]);
  });
});
