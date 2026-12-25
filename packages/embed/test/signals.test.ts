import { describe, expect, it } from 'vitest';
import { isSignal } from '../src/signals.ts';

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
