import type { SiteSettings } from '@website-assistant/core';
import { sampleWebsite } from '@website-assistant/core/testing';
import { describe, expect, it } from 'vitest';
import { firstSettings } from '../src/new-site/first-settings.ts';
import { toDoFor } from '../src/overview/to-do.ts';

const NOW = 1000;
const FREE = { id: 'free', name: 'Free', provider: null, price: { in: 0, out: 0 }, judge: 'free' };
const HAIKU = { ...FREE, id: 'haiku', provider: 'anthropic' as const };
const LUNA = { ...FREE, id: 'luna', provider: 'openai' as const };
const MODELS = [FREE, HAIKU, LUNA];
const LIVE = { published: 1, startsAt: null, endsAt: null };
const USED = { isVisited: true, refusedAt: { month: null, day: null } };
const NO_WEBSITE = { settings: null, readAt: null, failingSince: null, isUsed: false };
const WEBSITE = { ...NO_WEBSITE, settings: sampleWebsite() };
const READY = {
  ai: { models: MODELS, keys: [] },
  texts: [LIVE],
  use: USED,
  website: NO_WEBSITE,
};

function settingsWith(change: Partial<SiteSettings>): { settings: SiteSettings } {
  const origin = 'https://example.com';
  const first = firstSettings({
    name: 'Shop',
    origin,
    locale: 'en',
    models: { writer: 'free', judge: 'free' },
  });
  const contacts = [{ label: 'Call', href: 'tel:0700 000 000' }];
  return { settings: { ...first, contacts, ...change } };
}

describe('what an assistant still needs', () => {
  it('is nothing when it can answer, and visitors ask', () => {
    expect(toDoFor(settingsWith({}), READY, NOW)).toStrictEqual([]);
  });

  it('is a key for each provider whose model it uses, and only once', () => {
    const two = settingsWith({ models: { writer: 'haiku', judge: 'luna' } });
    expect(toDoFor(two, READY, NOW)).toStrictEqual([
      { kind: 'no key', provider: 'anthropic' },
      { kind: 'no key', provider: 'openai' },
    ]);
    const one = settingsWith({ models: { writer: 'haiku', judge: 'haiku' } });
    expect(toDoFor(one, READY, NOW)).toHaveLength(1);
    const keys = [{ provider: 'anthropic' as const, canBeOpened: true }];
    expect(toDoFor(one, { ...READY, ai: { models: MODELS, keys } }, NOW)).toStrictEqual([]);
  });

  it('is the same key once more when the server can no longer read it', () => {
    const one = settingsWith({ models: { writer: 'haiku', judge: 'haiku' } });
    const keys = [{ provider: 'anthropic' as const, canBeOpened: false }];
    expect(toDoFor(one, { ...READY, ai: { models: MODELS, keys } }, NOW)).toStrictEqual([
      { kind: 'closed key', provider: 'anthropic' },
    ]);
  });

  it('is another model when a release has taken one away', () => {
    const old = settingsWith({ models: { writer: 'free', judge: 'gone' } });
    expect(toDoFor(old, READY, NOW)).toStrictEqual([{ kind: 'no such model', model: 'gone' }]);
  });

  it('is a text that visitors get now, not one that is over or not yet live', () => {
    const texts = [
      { ...LIVE, published: null },
      { ...LIVE, startsAt: NOW + 1 },
      { ...LIVE, endsAt: NOW },
    ];
    const website = { ...WEBSITE, readAt: NOW };
    expect(toDoFor(settingsWith({}), { ...READY, texts, website }, NOW)).toStrictEqual([
      { kind: 'no texts' },
    ]);
  });

  it('is a text or a website when there is neither, but not while the website is read at first', () => {
    const empty = { ...READY, texts: [] };
    expect(toDoFor(settingsWith({}), empty, NOW)).toStrictEqual([{ kind: 'nothing' }]);
    expect(toDoFor(settingsWith({}), { ...empty, website: WEBSITE }, NOW)).toStrictEqual([]);
    const website = { ...WEBSITE, readAt: NOW, isUsed: true };
    expect(toDoFor(settingsWith({}), { ...empty, website }, NOW)).toStrictEqual([]);
  });

  it('is a website that cannot be read', () => {
    const website = { ...WEBSITE, failingSince: NOW };
    expect(toDoFor(settingsWith({}), { ...READY, website }, NOW)).toStrictEqual([
      { kind: 'website away' },
    ]);
    expect(toDoFor(settingsWith({}), { ...READY, texts: [], website }, NOW)).toStrictEqual([
      { kind: 'no texts' },
      { kind: 'website away' },
    ]);
  });

  it('is the code on the site, once there is an address for it', () => {
    const quiet = { ...READY, use: { ...USED, isVisited: false } };
    expect(toDoFor(settingsWith({}), quiet, NOW)).toStrictEqual([{ kind: 'no questions' }]);
    expect(toDoFor(settingsWith({ origins: [], contacts: [] }), quiet, NOW)).toStrictEqual([
      { kind: 'no contacts' },
      { kind: 'no address' },
    ]);
  });

  it('is more money, until a cap is higher than the one that was reached', () => {
    const caps = { month: 10, day: 2, warnAt: 80 };
    const use = { ...USED, refusedAt: { month: 12_000_000_000, day: 1_000_000_000 } };
    // The one that turned somebody away, as in the alert, and not the one that is set now.
    expect(toDoFor(settingsWith({ caps }), { ...READY, use }, NOW)).toStrictEqual([
      { kind: 'month cap', amount: 12 },
    ]);
  });

  it('is money for an assistant that may spend nothing, once somebody has asked', () => {
    const free = settingsWith({ caps: { month: 1.07, day: 0, warnAt: 80 } });
    expect(toDoFor(free, READY, NOW)).toStrictEqual([]);
    const use = { ...USED, refusedAt: { month: 1_070_000_000, day: 0 } };
    expect(toDoFor(free, { ...READY, use }, NOW)).toStrictEqual([
      { kind: 'month cap', amount: 1.07 },
      { kind: 'day cap', amount: 0 },
    ]);
  });
});
