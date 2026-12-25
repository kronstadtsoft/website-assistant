import { demoEmbedder } from '@website-assistant/core/demo';
import { must } from '@website-assistant/core/must';
import { fillerTexts } from '@website-assistant/core/testing';
import { describe, expect, it } from 'vitest';
import { recallOf } from '../src/recall.ts';
import type { TestSite } from '../src/test-site.ts';
import { sampleQuestion, sampleSite } from '../testing/sample.ts';

/** So large that it is not read whole. */
function largeSite(): TestSite {
  const small = sampleSite();
  const fillers = fillerTexts().map(({ textId, title, body }) => ({
    id: textId,
    by: 'website' as const,
    title,
    path: `/${textId}`,
    paragraphs: body.split('\n\n'),
  }));
  return {
    ...small,
    sections: [...fillers, ...small.sections],
    questions: [
      sampleQuestion({ id: 'found' }),
      sampleQuestion({ id: 'elsewhere', gold: ['filler-9'], also: [['hours', 'filler-8']] }),
      sampleQuestion({ id: 'also', gold: ['filler-9'], also: [['hours']] }),
      sampleQuestion({ id: 'unanswered', type: 'near_miss', gold: [], must: [] }),
    ],
  };
}

describe('the recall of the search', () => {
  it('counts the questions that have everything they need, by words', async () => {
    expect(await recallOf([largeSite()], [largeSite()], null)).toStrictEqual([
      { lang: 'ro', share: { of: 2, all: 3 }, missed: ['magazin/elsewhere'] },
    ]);
  });

  it('asks only what visitors of the chosen sites ask', async () => {
    const noise = { ...largeSite(), id: 'another' };
    const [recall] = await recallOf([sampleSite()], [sampleSite(), noise], null);
    expect(recall?.share).toStrictEqual({ of: 1, all: 1 });
  });

  it('looks for what the search of the product gets, which has no phone numbers', async () => {
    const site = largeSite();
    const [hours] = site.sections.slice(-1);
    const number = { ...must(hours), id: 'number', paragraphs: ['Vechi: 0722 123 456.'] };
    const question = sampleQuestion({ q: '0722 123 456?', gold: ['number'] });
    const asked = { ...site, sections: [...site.sections, number], questions: [question] };
    const [recall] = await recallOf([asked], [asked], null);
    expect(recall?.share).toStrictEqual({ of: 0, all: 1 });
  });

  it('learns the texts first when it searches by meaning', async () => {
    const [recall] = await recallOf([largeSite()], [largeSite()], demoEmbedder());
    expect(recall?.missed).not.toContain('magazin/found');
  });

  it('does not count a site that is read whole', async () => {
    await expect(recallOf([sampleSite()], [sampleSite()], null)).rejects.toThrow(
      'was searched by: all',
    );
  });
});
