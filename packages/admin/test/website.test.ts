import type { WebsiteSettings } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import { words } from '../src/messages/messages.ts';
import { matching, pageFilterIn } from '../src/website/page-filter.ts';
import { nameOf, readable } from '../src/website/page-name.ts';
import {
  formOf,
  isWrongAddress,
  rulesAbout,
  rulesIn,
  settingsFrom,
  switched,
} from '../src/website/website-form.ts';

const SETTINGS: WebsiteSettings = {
  address: 'https://example.com/',
  leaveOut: ['/blog/*', '/cos'],
  rhythm: 'week',
};
const MENU = 'https://example.com/meniu/';

describe('what somebody types about the website', () => {
  it('stays the same when nobody changes it', () => {
    expect(settingsFrom(formOf(SETTINGS))).toStrictEqual(SETTINGS);
  });

  it('is an address also without its beginning, and each rule once', () => {
    const leaveOut = '/cos\n\n /cos/\nhttps://example.com/cos\n/știri/*';
    const typed = { ...formOf(SETTINGS), address: ' www.example.com ', leaveOut };
    expect(settingsFrom(typed)).toMatchObject({
      address: 'https://www.example.com',
      leaveOut: ['/cos', '/%C8%99tiri/*'],
    });
  });

  it.each([
    ['', false],
    ['example.com', false],
    ['http://example.com', false],
    ['two words', true],
    ['   ', true],
    ['https://name:password@example.com', true],
    [`example.com/${'a'.repeat(500)}`, true],
  ])('says whether "%s" is no address', (typed, isWrong) => {
    expect(isWrongAddress(typed)).toBe(isWrong);
  });

  it.each([
    ['/blog/*\n/cos?pas=1\nhttp://example.com/blog/*', null],
    ['/cos\nblog', words.website.badRule('blog')],
    ['/cos\n//', words.website.badRule('//')],
    ['/a*b', words.website.badRule('/a*b')],
    // A page of another website, which may have the same path as one of this website.
    ['/cos\nhttps://other.ro/meniu', words.website.badRule('https://other.ro/meniu')],
    [`/${'ș'.repeat(90)}`, words.website.longRule],
    [`/${'a'.repeat(600)}`, words.website.longRule],
    [Array.from({ length: 31 }, (_, index) => `/${index}`).join('\n'), words.website.tooManyRules],
    [Array.from({ length: 31 }, () => '/cos').join('\n'), null],
  ])('says what is wrong with the rules "%s"', (leaveOut, wrong) => {
    expect(rulesIn({ address: 'example.com', leaveOut }).wrong).toBe(wrong);
  });

  it('are not to blame while the address of the website is being typed', () => {
    const rules = ['/blog/*'];
    expect(rulesIn({ address: '', leaveOut: '/blog/*' })).toStrictEqual({ rules, wrong: null });
  });
});

describe('a page that staff take away', () => {
  const without = { ...SETTINGS, leaveOut: [...SETTINGS.leaveOut, '/meniu'] };

  it('is named, and can be given back', () => {
    expect(switched(SETTINGS, MENU)).toStrictEqual(without);
    expect(rulesAbout(without, 'https://example.com/meniu')).toStrictEqual(['/meniu']);
    expect(switched(without, 'https://example.com/meniu')).toStrictEqual(SETTINGS);
  });

  it('cannot be given back alone while a rule is about many', () => {
    const news = 'https://example.com/blog/iarna';
    const both = { ...SETTINGS, leaveOut: ['/blog/*', '/blog/iarna'] };
    expect(switched(SETTINGS, news)).toBeNull();
    expect(switched(both, news)).toBeNull();
    expect(rulesAbout(both, news)).toStrictEqual(['/blog/*', '/blog/iarna']);
  });

  it('does not take the others with it when its address ends in a star', () => {
    const star = switched(SETTINGS, 'https://example.com/%2A');
    expect(star?.leaveOut.at(-1)).toBe('/%2A');
  });

  it('has to have an address that fits into a rule', () => {
    expect(switched(SETTINGS, `https://example.com/${'a'.repeat(600)}`)).toBeNull();
  });

  it('is of the website that is read now, also when an earlier one had the same path', () => {
    const earlier = 'https://old.example.com/meniu';
    expect(rulesAbout(without, earlier)).toStrictEqual([]);
    expect(switched(without, earlier)).toBeNull();
    expect(switched(SETTINGS, earlier)).toBeNull();
  });
});

describe('the name of a page', () => {
  it('has the letters that people read', () => {
    expect(nameOf('https://www.example.com/%C8%99tiri?p=2', SETTINGS.address)).toBe('/știri?p=2');
    expect(readable('/caf%E9')).toBe('/caf%E9');
  });

  it('says where a page of the earlier website is', () => {
    expect(nameOf('https://old.example.com/contact', SETTINGS.address)).toBe(
      'old.example.com/contact',
    );
  });
});

describe('the list of pages', () => {
  const used = {
    changedAt: 1,
    id: 'a',
    url: MENU,
    state: 'read' as const,
    title: 'Meniu și prețuri',
  };
  const old = { ...used, id: 'b', url: 'https://example.com/b', state: 'failed' as const };
  const gone = { ...old, id: 'c', url: 'https://example.com/c', title: null };
  const out = { ...gone, id: 'd', state: 'left out' as const };
  const all = [used, old, gone, out];

  it('shows what somebody chose, and a text that is still used also as a problem', () => {
    expect(matching(all, {})).toStrictEqual(all);
    expect(matching(all, { show: 'used' })).toStrictEqual([used, old]);
    expect(matching(all, { show: 'problem' })).toStrictEqual([old, gone]);
    expect(matching(all, { show: 'left out' })).toStrictEqual([out]);
  });

  it('finds titles without their marks, and addresses', () => {
    expect(matching(all, { text: ' PRETURI ' })).toStrictEqual([used, old]);
    expect(matching(all, { text: 'com/c' })).toStrictEqual([gone, out]);
    const news = { ...gone, url: 'https://example.com/%C8%99tiri' };
    expect(matching([news], { text: 'stiri' })).toStrictEqual([news]);
    expect(matching([news], { text: '%C8%99tiri' })).toStrictEqual([news]);
  });

  it('takes only what makes sense from the address', () => {
    const nothing = { show: undefined, text: undefined, most: undefined };
    expect(pageFilterIn({ show: 'nonsense', text: 3, most: -1 })).toStrictEqual(nothing);
    const all300 = { show: 'used', text: 'a', most: 300 };
    expect(pageFilterIn(all300)).toStrictEqual(all300);
  });
});
