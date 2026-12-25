// What the assistant reads by itself.
import type { Current } from './given.ts';
import { pageTests } from './pages.ts';
import { roundTests } from './rounds.ts';
import { vectorTests } from './vectors.ts';
import { websiteTests } from './websites.ts';

export const READING: Record<string, (current: Current) => void> = {
  'a website': websiteTests,
  'the pages of a website': pageTests,
  'reading a website': roundTests,
  'the vectors of texts': vectorTests,
};
