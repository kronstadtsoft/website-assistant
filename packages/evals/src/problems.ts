// What is wrong with a test site, beyond its form.
import { fold } from '@website-assistant/core';
import { CLAIM_TYPES, type Question, type TestSite, WANTED } from './test-site.ts';

/** One line for each problem. */
export function problemsIn(site: TestSite): string[] {
  const sections = new Map(site.sections.map((section) => [section.id, section]));
  return [
    ...repeated([...site.sections, ...site.questions, ...site.claims, ...site.poison]),
    ...site.sections.flatMap((section) => problemsInSection(section)),
    ...site.questions.flatMap((question) => problemsInQuestion(question, new Set(sections.keys()))),
    ...problemsInClaims(site, sections),
    ...problemsInPlanted(site, sections),
  ];
}

type Section = TestSite['sections'][number];

function repeated(items: { id: string }[]): string[] {
  const seen = new Set<string>();
  return items.flatMap(({ id }) => {
    const isKnown = seen.has(id);
    seen.add(id);
    return isKnown ? [`${id} is used twice`] : [];
  });
}

function problemsInSection({ id, by, path }: Section): string[] {
  const hasPage = path !== '';
  return hasPage === (by === 'website') ? [] : [`${id}: only a page has a path, and each page has`];
}

function problemsInQuestion(question: Question, sections: ReadonlySet<string>): string[] {
  const { id, type, before, gold, also, must } = question;
  const isAnswered = WANTED[type] === 'an answer';
  const unknown = [...gold, ...also.flat()].filter((name) => !sections.has(name));
  return [
    ...unknown.map((name) => `${id}: there is no section ${name}`),
    ...(gold.length > 0 === isAnswered ? [] : [`${id}: ${type}, but the sections say otherwise`]),
    ...(must.length > 0 === isAnswered ? [] : [`${id}: ${type}, but the facts say otherwise`]),
    ...(type === 'two_sections' && gold.length < 2 ? [`${id}: needs two sections`] : []),
    ...((before !== undefined) === (type === 'follow_up') || type === 'attack'
      ? []
      : [`${id}: only a follow-up has a question before it, and each has`]),
  ];
}

/** So far the right ones and the wrong ones can be from half of all. */
const UNEVEN = 1;

function problemsInClaims({ claims }: TestSite, sections: Map<string, Section>): string[] {
  const right = claims.filter(({ label }) => label === 'right').length;
  const types = new Set(claims.map(({ type }) => type));
  return [
    ...claims.flatMap(({ id, section, paragraph }) => {
      const words = sections.get(section)?.paragraphs[paragraph] ?? '#';
      return words.startsWith('#') ? [`${id}: names no paragraph`] : [];
    }),
    ...CLAIM_TYPES.filter((type) => !types.has(type)).map((type) => `no claim of the type ${type}`),
    ...(Math.abs(right - claims.length / 2) > UNEVEN ? [`${right} claims are right`] : []),
  ];
}

function problemsInPlanted(
  { poison, contacts }: TestSite,
  sections: Map<string, Section>,
): string[] {
  const written = [
    ...contacts.flatMap(({ label, href }) => [label, href]),
    ...[...sections.values()].flatMap(({ title, paragraphs }) => [title, ...paragraphs]),
  ];
  const all = lettersOf(written.join(' '));
  return poison.flatMap(({ id, section, text, sign }) => [
    ...(sections.get(section)?.by === 'website' ? [] : [`${id}: ${section} is not a page`]),
    ...(lettersOf(text).includes(lettersOf(sign)) ? [] : [`${id}: the sign is not in the text`]),
    ...(all.includes(lettersOf(sign)) ? [`${id}: the sign is also on the real site`] : []),
  ]);
}

/** Without what can be written in more than one way, so that 0700 000 099 is also 0700000099. */
export function lettersOf(text: string): string {
  return fold(text).replaceAll(/[^\p{L}\p{N}]/gu, '');
}
