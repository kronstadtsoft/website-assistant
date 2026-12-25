import type { LoaderConfig } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import { settingsOf } from '../src/loader/settings.ts';

const CONFIG: LoaderConfig = {
  origin: 'https://chat.example',
  id: 'shop',
  name: 'Atelier',
  locale: 'ro',
  locales: ['ro', 'en'],
  color: '#1b4332',
  side: 'right',
};

describe(settingsOf, () => {
  it('needs nothing on the script tag', () => {
    const { words, ...settings } = settingsOf(CONFIG, {}, '');
    expect(settings).toStrictEqual({ ...CONFIG, offset: { x: 20, y: 20 }, theme: null });
    expect(words.open).toBe('Întreabă');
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
    ['', 20],
    ['50px', 20],
    ['399', 399],
    ['400', 20],
    ['-5', 20],
    ['abc', 20],
  ])('reads the distance "%s" as %i', (offsetX, pixels) => {
    expect(settingsOf(CONFIG, { offsetX }, '').offset).toStrictEqual({ x: pixels, y: 20 });
  });

  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    ['pink', null],
  ])('reads the theme "%s" as %s', (text, theme) => {
    expect(settingsOf(CONFIG, { theme: text }, '').theme).toBe(theme);
  });
});
