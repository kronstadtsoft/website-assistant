import { describe, expect, it } from 'vitest';
import {
  isOrigin,
  isSafeLink,
  isWebAddress,
  localeIn,
  localesOf,
  originOf,
} from '../../src/shared/values.ts';

describe(localeIn, () => {
  it.each([
    ['ro', 'ro'],
    ['en-GB', 'en'],
    ['EN', 'en'],
    ['rom', undefined],
    ['de', undefined],
    ['', undefined],
    [null, undefined],
  ])('finds in "%s" the language %s', (tag, locale) => {
    expect(localeIn(tag, ['ro', 'en'])).toBe(locale);
  });
});

describe(localesOf, () => {
  it('has only the languages in which the site has texts', () => {
    expect(localesOf({ texts: { en: 'Hello', ro: 'Salut' } })).toStrictEqual(['ro', 'en']);
    expect(localesOf({ texts: { ro: 'Salut' } })).toStrictEqual(['ro']);
  });
});

describe(originOf, () => {
  it.each([
    ['https://example.com', 'https://example.com'],
    ['https://example.com/', 'https://example.com'],
    ['https://Example.com:443/page?a=1', 'https://example.com'],
    ['https://example.com:8443', 'https://example.com:8443'],
    ['http://localhost:4402/', 'http://localhost:4402'],
    ['http://panel.localhost', 'http://panel.localhost'],
    ['http://127.0.0.1:80', 'http://127.0.0.1'],
    ['http://example.com', null],
    ['http://localhost.example.com', null],
    ['ftp://example.com', null],
    ['localhost:4402', null],
    ['example.com', null],
    ['', null],
  ])('finds in "%s" the origin %s', (address, origin) => {
    expect(originOf(address)).toBe(origin);
  });
});

describe(isOrigin, () => {
  it.each([
    'https://example.com/',
    'https://*.example.com',
    "https://a.example;script-src 'x'",
    '*',
  ])('does not take %s, which would change the rules of the browser', (text) => {
    expect(isOrigin(text)).toBe(false);
  });
});

describe(isSafeLink, () => {
  it.each([
    ['https://example.com', true],
    ['mailto:ana@example.com', true],
    ['tel:+40 (700) 000-011', true],
    ['http://example.com', false],
    ['mailto:', false],
    ['tel:1', false],
    ['tel:112;ext=5', false],
    ['data:text/html,x', false],
  ])('says of %s: %s', (text, isGood) => {
    expect(isSafeLink(text)).toBe(isGood);
  });
});

describe(isWebAddress, () => {
  it.each([
    ['https://example.com/meniu?a=1', true],
    ['http://example.com', false],
    ['https:///', false],
    ['https://[bad', false],
    ['https://example.com/a b', false],
    ['ftp://example.com', false],
  ])('says of %s: %s', (text, isGood) => {
    expect(isWebAddress(text)).toBe(isGood);
  });
});
