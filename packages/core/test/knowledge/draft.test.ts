import { describe, expect, it } from 'vitest';
import { Draft } from '../../src/knowledge/draft.ts';
import { visible } from '../../src/shared/plain-text.ts';
import { parse } from '../../src/shared/valid.ts';
import { sampleDraft } from '../../testing/index.ts';

describe(visible, () => {
  it('removes characters that nobody sees', () => {
    expect(visible('a\u200Bb\u202Ec\u{E0041}d ăș\uD83D 🚲')).toBe('abcd ăș 🚲');
    expect(visible('𝟎𝟕𝟐𝟐 și 𝐚𝐧𝐚')).toBe('0722 și ana');
  });
});

describe('the draft of a text', () => {
  it.each([
    ['title', { title: ' ' }],
    ['title', { title: ' \u200B' }],
    ['title', { title: 'a'.repeat(201) }],
    ['body', { body: ' \n ' }],
    ['body', { body: 'a'.repeat(20_001) }],
    ['body', { body: 'a'.repeat(2001), isExact: true }],
    ['url', { url: 'data:text/html,<script></script>' }],
    ['url', { url: 'http://example.test' }],
    ['startsAt', { startsAt: -1 }],
    ['endsAt', { startsAt: 5, endsAt: 5 }],
    ['endsAt', { startsAt: 5, endsAt: 4 }],
  ])('is refused with a wrong "%s"', (path, wrong) => {
    const draft = { ...sampleDraft('doi'), ...wrong };
    expect(() => parse(Draft, draft)).toThrow(`not valid: ${path}`);
  });

  it('stays as it was written, but for spaces around it and what no database keeps', () => {
    const { title, body } = parse(
      Draft,
      sampleDraft(' do\0i\n\t☕️\uD83D\n', { title: ' Un titlu ' }),
    );
    expect([title, body]).toStrictEqual(['Un titlu', 'doi\n\t☕️']);
  });
});
