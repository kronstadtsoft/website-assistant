import { describe, expect, it } from 'vitest';
import { isSignal, questionIn } from '../src/signals.ts';

describe(isSignal, () => {
  it.each<[unknown, boolean]>([
    [{ websiteAssistant: 'ready' }, true],
    [{ websiteAssistant: 'close' }, false],
    [{ other: 'ready' }, false],
    ['ready', false],
    [null, false],
    [undefined, false],
  ])('knows if %o says "ready"', (message, isReady) => {
    expect(isSignal(message, 'ready')).toBe(isReady);
  });
});

describe(questionIn, () => {
  it.each<[unknown, string | null]>([
    [{ websiteAssistantQuestion: 'Când?' }, 'Când?'],
    [{ websiteAssistantQuestion: 7 }, null],
    [{ websiteAssistant: 'ready' }, null],
    ['Când?', null],
  ])('finds in %o the question %s', (message, question) => {
    expect(questionIn(message)).toBe(question);
  });
});
