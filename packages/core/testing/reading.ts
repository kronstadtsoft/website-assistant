// What the models read, for tests that need no search.
import { createReading, type Reading } from '../src/answer/reading.ts';
import { createTrust } from '../src/answer/trust.ts';
import { cut } from '../src/knowledge/passages.ts';
import type { PublishedText } from '../src/knowledge/text-store.ts';
import type { SiteSettings } from '../src/site/settings.ts';
import { sampleSettings } from './samples.ts';

/** Of these texts, all is found. What the team wrote has nothing to do with the question. */
export function readingOf(
  all: PublishedText[],
  settings: Pick<SiteSettings, 'name' | 'contacts' | 'origins'> = sampleSettings(),
): Reading {
  const texts = all.map((text) => cut(text));
  const passages = texts.flatMap((text) => text.passages);
  const found = { by: 'all' as const, texts, passages, byTeam: [] };
  return createReading(settings, found, createTrust(settings, all));
}
