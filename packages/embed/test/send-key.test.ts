import { describe, expect, it } from 'vitest';
import { createSendKey } from '../src/chat/send-key.ts';

const ENTER = { key: 'Enter', shiftKey: false, isComposing: false, timeStamp: 1000 };

describe(createSendKey, () => {
  it.each([
    ['Enter', ENTER, true],
    ['Shift and Enter', { ...ENTER, shiftKey: true }, false],
    ['a letter', { ...ENTER, key: 'a' }, false],
    ['Enter inside a word', { ...ENTER, isComposing: true }, false],
  ])('knows what to do with %s', (_case, key, isPressed) => {
    expect(createSendKey().isPressed(key)).toBe(isPressed);
  });

  it('leaves out the Enter that Safari reports after the word has ended', () => {
    const sendKey = createSendKey();
    sendKey.endWord({ timeStamp: 998 });
    expect(sendKey.isPressed(ENTER)).toBe(false);
    expect(sendKey.isPressed({ ...ENTER, timeStamp: 1200 })).toBe(true);
  });

  it('sends at once when another key came after the word', () => {
    const sendKey = createSendKey();
    sendKey.endWord({ timeStamp: 990 });
    expect(sendKey.isPressed({ ...ENTER, key: '?', timeStamp: 995 })).toBe(false);
    expect(sendKey.isPressed(ENTER)).toBe(true);
  });

  it('sends with the second report of one Enter, as Chrome does for Korean', () => {
    const sendKey = createSendKey();
    expect(sendKey.isPressed({ ...ENTER, isComposing: true })).toBe(false);
    sendKey.endWord({ timeStamp: 1001 });
    expect(sendKey.isPressed({ ...ENTER, timeStamp: 1002 })).toBe(true);
  });
});
