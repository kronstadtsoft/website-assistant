import { describe, expect, it } from 'vitest';
import { languageOf } from '../src/chat/language.ts';
import { SITE } from './browser.ts';

const ROMANIAN = {
  scope: 'Întreabă.',
  suggestions: [],
  fallback: 'Nu știu.',
  greeting: null,
  button: null,
  field: null,
};
const ROMANIAN_ONLY = { ...SITE, texts: { ro: ROMANIAN } };

describe(languageOf, () => {
  it('takes the texts of the site in the main language when it has no others', () => {
    const { words, texts } = languageOf(ROMANIAN_ONLY, 'en');
    expect(words.send).toBe('Send');
    expect(texts).toStrictEqual(ROMANIAN);
  });
});
