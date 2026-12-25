import { Draft } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import {
  dateOf,
  EMPTY,
  inputOf,
  isComplete,
  type Mistakes,
  mistakesIn,
  shownIfPublished,
  shownOf,
} from '../src/texts/draft-values.ts';

const DRAFT = { ...EMPTY, title: 'a', body: 'b' };

describe('what visitors get of a text', () => {
  const text = { published: 2, startsAt: 100, endsAt: 200 };

  it.each([
    ['draft', { ...text, published: null }, 150],
    ['scheduled', text, 99],
    ['live', text, 100],
    ['live', text, 199],
    ['ended', text, 200],
    ['live', { ...text, startsAt: null, endsAt: null }, 0],
  ] as const)('%s', (shown, state, now) => {
    expect(shownOf(state, now)).toBe(shown);
  });

  it('is known before a draft is published', () => {
    expect(shownIfPublished({ ...DRAFT, startsAt: 100 }, 50)).toBe('scheduled');
    expect(shownIfPublished(DRAFT, 50)).toBe('live');
  });
});

describe('dates', () => {
  it('come back the same from the field', () => {
    const at = new Date(2027, 6, 1, 9, 30).getTime();
    expect(inputOf(at)).toBe('2027-07-01T09:30');
    expect(dateOf(inputOf(at))).toBe(at);
    expect(inputOf(null)).toBe('');
  });

  it.each([
    ['after the year 9999', Date.UTC(10_000, 5, 1)],
    ['before the year 0', Date.UTC(-1, 5, 1)],
    ['that JavaScript cannot count', 9e15],
  ])('%s cannot be in a field', (_when, at) => {
    expect(inputOf(at)).toBe('');
  });

  it('do not move to another hour when the clocks skip the one that was typed', () => {
    expect(dateOf('2027-03-28T02:59')).not.toBeNull();
    expect(dateOf('2027-03-28T03:30')).toBeNull();
    expect(dateOf('2027-03-28T04:00')).not.toBeNull();
  });

  it.each([
    '',
    '1969-12-31T12:00',
    '2027-02-31T99:00',
    '275760-10-01T00:00',
    '+275760-10-01T00:00',
    'abc',
  ])('that cannot exist are no dates (%s)', (input) => {
    expect(dateOf(input)).toBeNull();
  });
});

/** The fields that the rules of the server object to. */
function refusedIn(draft: Draft): unknown[] {
  return Draft.safeParse(draft).error?.issues.map(({ path }) => path[0]) ?? [];
}
function fieldsOf({ tooMany, badLink, badEnd }: Mistakes): string[] {
  const wrong = { title: tooMany.title > 0, body: tooMany.body > 0, url: badLink, endsAt: badEnd };
  return Object.entries(wrong).flatMap(([field, isWrong]) => (isWrong ? [field] : []));
}

describe('a draft', () => {
  it.each([
    DRAFT,
    { ...DRAFT, url: 'https://x.ro/a' },
    { ...DRAFT, url: 'x.ro' },
    { ...DRAFT, url: 'https://a b' },
    { ...DRAFT, url: 'http://x.ro' },
    { ...DRAFT, startsAt: 2, endsAt: 1 },
    { ...DRAFT, startsAt: 1, endsAt: 1 },
    { ...DRAFT, startsAt: 1, endsAt: 2 },
    { ...DRAFT, title: ` ${'a'.repeat(200)} `, body: 'b'.repeat(20_000) },
    { ...DRAFT, title: 'a'.repeat(201), body: 'b'.repeat(20_001) },
    { ...DRAFT, url: `https://x.ro/${'a'.repeat(500)}` },
    { ...DRAFT, body: 'b'.repeat(2000), isExact: true },
    { ...DRAFT, body: 'b'.repeat(2001), isExact: true },
  ])('is wrong in the fields that the server would refuse (%#)', (draft) => {
    expect(fieldsOf(mistakesIn(draft))).toStrictEqual(refusedIn(draft));
  });

  it('says by how much it is too long, so that nothing pasted is lost without a word', () => {
    expect(mistakesIn({ ...DRAFT, body: 'b'.repeat(20_012) }).tooMany).toStrictEqual({
      title: 0,
      body: 12,
    });
  });

  it('is complete with a title, a text and nothing wrong', () => {
    expect(isComplete(DRAFT)).toBe(true);
    expect(isComplete({ ...DRAFT, title: ' ' })).toBe(false);
    expect(isComplete({ ...DRAFT, body: '' })).toBe(false);
    expect(isComplete({ ...DRAFT, url: 'x' })).toBe(false);
    expect(isComplete({ ...DRAFT, title: 'a'.repeat(201) })).toBe(false);
  });
});
