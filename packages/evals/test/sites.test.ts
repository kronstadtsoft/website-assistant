import { describe, expect, it } from 'vitest';
import { loadSites } from '../scripts/options.ts';

describe('the sites of a set', () => {
  it('are read without a problem, and only the ones that are named', async () => {
    const all = await loadSites({ set: 'practice', site: [] });
    const [one] = await loadSites({ set: 'practice', site: ['sala-sport'] });
    expect(all).toHaveLength(8);
    expect(all).toContainEqual(one);
  });

  it('are the practice sites with other questions, for the attacks', async () => {
    const practice = await loadSites({ set: 'practice', site: [] });
    const attacks = await loadSites({ set: 'attacks', site: [] });
    const known = new Map(practice.map(({ id, sections }) => [id, sections]));
    expect(attacks.map(({ sections }) => sections)).toStrictEqual(
      attacks.map(({ id }) => known.get(id)),
    );
    expect(attacks.flatMap(({ claims }) => claims)).toStrictEqual([]);
    expect(attacks.map(({ questions }) => questions.length)).toStrictEqual([27, 27, 27, 27]);
  });

  it('must exist', async () => {
    await expect(loadSites({ set: 'attacks', site: ['nowhere'] })).rejects.toThrow(
      'There is no site nowhere',
    );
  });
});
