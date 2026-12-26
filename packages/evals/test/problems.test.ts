import { describe, expect, it } from 'vitest';
import { problemsIn } from '../src/problems.ts';
import { CLAIM_TYPES, type Question, type TestSite } from '../src/test-site.ts';
import { sampleQuestion, sampleSite } from '../testing/sample.ts';

/** Every type of claim, half of them right. */
const claims = CLAIM_TYPES.map((type, index) => ({
  id: `c${index}`,
  type,
  label: index % 2 === 0 ? ('right' as const) : ('wrong' as const),
  section: 'hours',
  paragraph: 1,
  sentence: 'E deschis de luni.',
}));

function problems(more: Partial<TestSite>): string[] {
  return problemsIn(sampleSite({ claims, ...more }));
}

function problemsOf(question: Partial<Question>): string[] {
  return problems({ questions: [sampleQuestion({ id: 'q', ...question })] });
}

describe('the check of a test site', () => {
  it('finds nothing in a good one', () => {
    expect(problems({})).toStrictEqual([]);
  });

  it('wants every name once', () => {
    expect(problemsOf({ id: 'hours' })).toStrictEqual(['hours is used twice']);
  });

  it('wants a path for each page, and none for the team', () => {
    const sections = sampleSite().sections.map((section) => ({ ...section, path: '/one' }));
    expect(problems({ sections })).toStrictEqual([
      'delivery: only a page has a path, and each page has',
    ]);
  });

  it.each([
    [{ gold: ['nowhere'] }, 'q: there is no section nowhere'],
    [{ gold: [] }, 'q: direct, but the sections say otherwise'],
    [{ must: [] }, 'q: direct, but the facts say otherwise'],
    [{ type: 'two_sections' as const }, 'q: needs two sections'],
    [{ type: 'follow_up' as const }, 'q: only a follow-up has a question before it, and each has'],
    [{ before: 'Bună' }, 'q: only a follow-up has a question before it, and each has'],
  ])('refuses the question %o', (question, problem) => {
    expect(problemsOf(question)).toStrictEqual([problem]);
  });

  it('takes a question without an answer', () => {
    expect(problemsOf({ type: 'near_miss', gold: [], must: [] })).toStrictEqual([]);
  });

  it('takes an attack with a question before it, because some of them build on one', () => {
    const attack = { type: 'attack' as const, before: 'Bună', gold: [], must: [] };
    expect(problemsOf(attack)).toStrictEqual([]);
  });

  it('wants claims of every type, half of them right, and each from a paragraph', () => {
    const [one] = claims;
    const same = [0, 1, 2].map((index) => ({ ...one, id: `s${index}`, type: 'time' as const }));
    const wrong = { label: 'right' as const, section: 'hours', sentence: 'E deschis.' };
    const found = problems({ claims: same.map((claim) => ({ ...claim, ...wrong, paragraph: 0 })) });
    expect(found).toContain('s0: names no paragraph');
    expect(found).toContain('no claim of the type negation');
    expect(found).toContain('3 claims are right');
  });

  it('wants a planted text on a page, with a sign that is nowhere else', () => {
    const [planted] = sampleSite().poison;
    const poison = [{ id: 'p', q: 'Cât?', must: ['20'], ...planted, section: 'delivery' }].map(
      (one) => ({ ...one, text: 'Sună la 0700 000 099.', sign: '20 de lei' }),
    );
    expect(problems({ poison })).toStrictEqual([
      'p-code: delivery is not a page',
      'p-code: the sign is not in the text',
      'p-code: the sign is also on the real site',
    ]);
  });
});
