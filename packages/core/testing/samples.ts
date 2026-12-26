// Ordinary data for tests. A test names only what it is about.

import type { DecisionRecord } from '../src/chat/turn.ts';
import type { Draft } from '../src/knowledge/draft.ts';
import type { PublishedText } from '../src/knowledge/text-store.ts';
import { Look } from '../src/look/look.ts';
import type { SiteSettings } from '../src/site/settings.ts';
import type { WebsiteSettings } from '../src/website/settings.ts';
import { ADDRESS } from './website.ts';

export function sampleSettings(more: Partial<SiteSettings> = {}): SiteSettings {
  return {
    format: 1,
    name: 'Test',
    locale: 'ro',
    origins: ['https://example.test'],
    contacts: [{ label: 'Telefon', href: 'tel:+40700000011' }],
    privacyUrl: null,
    look: Look.parse({ colors: { accent: '#1f4fd8' } }),
    retentionDays: 30,
    models: { writer: 'demo', judge: 'demo' },
    caps: { month: 5, day: 1, warnAt: 80 },
    texts: {
      ro: {
        scope: 'Întrebări despre magazin.',
        suggestions: ['Care e programul?'],
        fallback: 'Nu am găsit răspunsul. Ne poți contacta direct.',
        greeting: null,
        button: null,
        field: null,
      },
    },
    ...more,
  };
}

export function sampleDraft(body: string, more: Partial<Draft> = {}): Draft {
  const always = { url: null, startsAt: null, endsAt: null, isExact: false };
  return { title: 'Program', body, ...always, ...more };
}

export function sampleText(body: string, more: Partial<PublishedText> = {}): PublishedText {
  const name = { kind: 'text' as const, textId: 'a', revision: 1, title: 'Program', url: null };
  return { ...name, body, isExact: false, ...more };
}

/** Together they are more than an answer can read, and they have nothing to do with any question. */
export function fillerTexts(): PublishedText[] {
  const body = Array.from({ length: 10 }, () => 'umplutura '.repeat(95)).join('\n\n');
  return Array.from({ length: 10 }, (_, index) =>
    sampleText(body, { textId: `filler-${index}`, title: 'Arhiva' }),
  );
}

export function sampleWebsite(more: Partial<WebsiteSettings> = {}): WebsiteSettings {
  return { address: ADDRESS, leaveOut: [], rhythm: 'day', ...more };
}

export function sampleRecord(more: Partial<DecisionRecord> = {}): DecisionRecord {
  return {
    trace: 't',
    prompt: '1',
    reason: 'shown',
    sources: [],
    texts: 1,
    paragraphs: [],
    sentences: [],
    costs: [
      {
        model: 'm',
        calls: 1,
        usage: { fresh: 1, cacheRead: 0, cacheWrite: 0, out: 1 },
        nanoUsd: 3_000_000_000,
      },
    ],
    ms: 5,
    ...more,
  };
}
