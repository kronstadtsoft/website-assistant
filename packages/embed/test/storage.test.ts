import { afterEach, describe, expect, it, vi } from 'vitest';
import { isText } from '../src/checks.ts';
import { openTabStorage } from '../src/storage.ts';
import { stubBlockedStorage, stubStorage } from './browser.ts';

describe(openTabStorage, () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps texts and lists in the tab', () => {
    const kept = stubStorage();
    const storage = openTabStorage();
    storage.keepText('draft', 'Cât costă');
    storage.keepList('tokens', ['a', 'b']);
    expect([...kept]).toStrictEqual([
      ['draft', 'Cât costă'],
      ['tokens', '["a","b"]'],
    ]);
    expect(storage.text('draft')).toBe('Cât costă');
    expect(storage.list('tokens', isText)).toStrictEqual(['a', 'b']);
  });

  it('leaves nothing behind for an empty text and an empty list', () => {
    const kept = stubStorage(
      new Map([
        ['draft', 'x'],
        ['tokens', '["a"]'],
      ]),
    );
    const storage = openTabStorage();
    storage.keepText('draft', '');
    storage.keepList('tokens', []);
    expect([...kept]).toStrictEqual([]);
  });

  it.each([
    ['nothing', '', []],
    ['a text that is cut off', '["a"', []],
    ['something else than a list', '{"0":"a"}', []],
    ['a text in quotes', '"abc"', []],
    ['null', 'null', []],
    ['a list with strange items', '["a",1,null,{},"b"]', ['a', 'b']],
  ])('reads a list from %s', (_case, content, items) => {
    stubStorage(new Map([['tokens', content]]));
    expect(openTabStorage().list('tokens', isText)).toStrictEqual(items);
  });

  it('remembers for as long as the page is open when the browser blocks storage', () => {
    stubBlockedStorage();
    const storage = openTabStorage();
    expect(storage.text('draft')).toBeNull();
    storage.keepText('draft', 'Cât costă');
    storage.keepList('tokens', ['a']);
    expect(storage.text('draft')).toBe('Cât costă');
    expect(storage.list('tokens', isText)).toStrictEqual(['a']);
    storage.keepText('draft', '');
    expect(storage.text('draft')).toBeNull();
  });

  it('remembers what no longer fits, and not the old text', () => {
    stubStorage(new Map([['draft', 'old']]));
    vi.spyOn(sessionStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const storage = openTabStorage();
    storage.keepText('draft', 'new');
    expect(storage.text('draft')).toBe('new');
  });
});
