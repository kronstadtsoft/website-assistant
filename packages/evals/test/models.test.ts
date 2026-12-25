import { describe, expect, it } from 'vitest';
import { createBudget } from '../src/budget.ts';
import { connected, namesOf } from '../src/models.ts';

const KEY = { secret: '', region: 'world', workspace: null } as const;

describe('the models of a run', () => {
  it('are those of a new site, unless somebody names the one that checks', () => {
    expect(namesOf('claude-haiku').judge).toBe('claude-haiku-thinking');
    expect(namesOf('claude-haiku', 'claude-haiku').judge).toBe('claude-haiku');
    expect(namesOf('demo')).toStrictEqual({ writer: 'demo', judge: 'demo' });
  });

  it('are in the list', () => {
    expect(() => namesOf('claude-1')).toThrow('There are only these models');
  });

  it('never give the key of one provider to another one', () => {
    expect(() => namesOf('claude-haiku', 'gpt-luna')).toThrow('the same provider');
  });

  it('need a key, except for the demo', () => {
    expect(() => connected(namesOf('claude-haiku'), KEY)).toThrow('AI_KEY is missing');
    expect(connected(namesOf('demo'), KEY).writer.name).toBe('demo');
  });
});

describe('the money of a run', () => {
  it('counts what earlier commands have spent', () => {
    const budget = createBudget(100, 70);
    expect(budget.take(31)).toBe(false);
    expect(budget.take(30)).toBe(true);
    budget.back(20);
    expect(budget.spent()).toBe(80);
  });
});
