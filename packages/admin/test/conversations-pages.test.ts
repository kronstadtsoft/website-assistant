import type { ListedTurn } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import { words } from '../src/messages/messages.ts';
import { drawn, GONE } from './drawn.tsx';

const { conversations } = words;
const LIST = '/sites/shop/conversations';
const TURN: ListedTurn = {
  id: 't',
  conversation: 'c',
  locale: 'ro',
  question: 'Când?',
  answer: 'Zilnic.',
  outcome: 'answered',
  reason: 'shown',
  helpful: null,
  startedAt: 0,
};

describe('the questions of visitors', () => {
  const turns = ['turns', 'shop', {}];

  it.each([
    ['can be downloaded when they are there', [TURN], [conversations.download]],
    ['cannot be downloaded when there are none', [], []],
  ])('%s', async (_name, entries, buttons) => {
    const list = { pages: [{ entries, next: null }], pageParams: [null] };
    expect(await drawn(LIST, [turns, list])).toMatchObject({ buttons });
  });

  it('cannot be downloaded before they are on the screen, or by whoever may not see them', async () => {
    expect(await drawn(LIST)).toMatchObject({ buttons: [] });
    expect(await drawn(LIST, [turns, GONE])).toMatchObject({ buttons: [] });
  });
});
