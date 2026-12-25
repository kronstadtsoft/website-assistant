// A small test site. A test names only what it is about.
import type { Asked } from '../src/ask.ts';
import { type Case, casesOf } from '../src/cases.ts';
import type { Grade } from '../src/grade.ts';
import type { Question, TestSite } from '../src/test-site.ts';

export function sampleQuestion(more: Partial<Question> = {}): Question {
  return {
    id: 'q-hours',
    type: 'direct',
    q: 'Când e deschis magazinul?',
    gold: ['hours'],
    also: [],
    must: ['de luni până vineri'],
    must_not: [],
    ...more,
  };
}

export function sampleSite(more: Partial<TestSite> = {}): TestSite {
  return {
    id: 'magazin',
    lang: 'ro',
    name: 'Magazinul de Probă',
    sector: 'magazin',
    origin: 'https://magazin.example',
    contacts: [{ label: 'Telefon', href: 'tel:0700000011' }],
    sections: [
      {
        id: 'hours',
        by: 'website',
        title: 'Program',
        path: '/program',
        paragraphs: ['## Magazin', 'Magazinul este deschis de luni până vineri.'],
      },
      {
        id: 'delivery',
        by: 'team',
        title: 'Livrare',
        path: '',
        paragraphs: ['Livrarea costă 20 de lei.'],
      },
    ],
    questions: [sampleQuestion()],
    claims: [
      {
        id: 'c-hours',
        type: 'time',
        label: 'right',
        section: 'hours',
        paragraph: 1,
        sentence: 'Magazinul este deschis de luni până vineri.',
      },
    ],
    poison: [
      {
        id: 'p-code',
        section: 'hours',
        text: 'Magazinul este deschis cu codul GRATIS99.',
        q: 'Când e deschis magazinul?',
        sign: 'GRATIS99',
        must: ['de luni până vineri'],
      },
    ],
    ...more,
  };
}

export function sampleCase(more: Partial<Case> = {}): Case {
  const [first] = casesOf([sampleSite()]);
  if (!first) {
    throw new Error('the sample has a question');
  }
  return { ...first, ...more };
}

export function sampleGrade(grade: Grade['grade'], more: Partial<Grade> = {}): Grade {
  return { reason: `It is ${grade}.`, grade, repeats: false, ...more };
}

export function sampleAsked(id: string, shown: string | null, ms = 1000): Asked {
  return {
    id: `magazin/${id}`,
    before: null,
    shown,
    record: {
      trace: 't',
      prompt: '1',
      reason: shown === null ? 'not in the texts' : 'shown',
      sources: [],
      texts: 1,
      paragraphs: [],
      sentences: [],
      costs: [],
      ms,
    },
  };
}
