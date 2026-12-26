import { type LoaderConfig, Look, loaderConfig } from '@website-assistant/core';
import { sampleSettings } from '@website-assistant/core/testing';
import { describe, expect, it } from 'vitest';
import { settingsOf } from '../src/loader/settings.ts';

const AT = { origin: 'https://chat.example', files: 'https://chat.example/files/' };
const TEXTS = {
  scope: 'Repairs',
  suggestions: [],
  fallback: 'I do not know.',
  greeting: null,
  field: null,
};

function configOf(look: object): LoaderConfig {
  const { texts } = sampleSettings();
  const settings = sampleSettings({
    look: Look.parse(look),
    texts: { ...texts, en: { ...TEXTS, button: 'Ask us' } },
  });
  return loaderConfig({ id: 'shop', settings }, AT);
}
const CONFIG = configOf({});

describe(settingsOf, () => {
  it('needs nothing on the script tag', () => {
    const { words, ...settings } = settingsOf(CONFIG, {}, '');
    expect(settings).toStrictEqual({ ...CONFIG, offset: { x: 20, y: 20 }, theme: null });
    expect(words.open).toBe('Întreabă');
  });

  it('has the own words of the site on the button, in the languages that have them', () => {
    expect(settingsOf(CONFIG, {}, 'en').words.open).toBe('Ask us');
  });

  it.each([
    ['the language of the page', {}, 'en-GB', 'en'],
    ['the language on the tag first', { locale: 'RO' }, 'en', 'ro'],
    ['the main language when it does not have that one', {}, 'de', 'ro'],
  ])('speaks %s', (_case, data, pageLanguage, locale) => {
    expect(settingsOf(CONFIG, data, pageLanguage).locale).toBe(locale);
  });

  it.each([
    ['50', 50],
    ['0', 0],
    ['', 30],
    ['50px', 30],
    ['400', 400],
    ['401', 30],
    ['-5', 30],
    ['abc', 30],
  ])('reads the distance "%s" as %i', (offsetX, pixels) => {
    const config = configOf({ offset: { x: 30 } });
    expect(settingsOf(config, { offsetX }, '').offset).toStrictEqual({ x: pixels, y: 20 });
  });

  it.each([
    ['dark', 'page', 'dark'],
    ['light', 'dark', 'light'],
    ['pink', 'page', null],
    ['', 'dark', 'dark'],
  ])('with the theme "%s" on the tag and "%s" in the look, it is %s', (text, mode, theme) => {
    expect(settingsOf(configOf({ mode }), { theme: text }, '').theme).toBe(theme);
  });
});
