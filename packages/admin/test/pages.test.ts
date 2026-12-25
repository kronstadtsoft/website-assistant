import { describe, expect, it } from 'vitest';
import { PAGES, placeIn } from '../src/server/pages.ts';

describe('the pages of a long list', () => {
  it('begin at the newest entry, and then where the server says', () => {
    expect(placeIn(PAGES.initialPageParam)).toStrictEqual({});
    const next = { at: 12, id: 'a' };
    expect(PAGES.getNextPageParam({ entries: [], next })).toBe(next);
    expect(placeIn(next)).toStrictEqual({ at: '12', id: 'a' });
  });
});
