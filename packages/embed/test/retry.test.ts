import { must } from '@website-assistant/core/must';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAsking } from '../src/chat/asking.ts';
import { stubStorage, TURN } from './browser.ts';
import { last, openChat, settled, shown, type TestChat } from './chat.ts';

/** The first question got no answer, and the visitor went on with another one. */
async function passedOver(): Promise<TestChat> {
  const chat = openChat();
  chat.conversation.ask('Când?');
  await last(chat.asked).fail('unavailable');
  chat.conversation.ask('Unde?');
  await last(chat.asked).answer({ text: 'Aici.' });
  return chat;
}

function retryFirst({ conversation }: TestChat): void {
  conversation.retry(must(conversation.state().turns.find(({ question }) => question === 'Când?')));
}

/** The same chat, after the page was loaded again. */
function reloaded({ server }: TestChat): TestChat {
  return openChat(server.turns);
}

describe(createAsking, () => {
  beforeEach(() => {
    stubStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('puts a question that is asked again after the others, as the server does', async () => {
    const chat = await passedOver();
    retryFirst(chat);
    expect(shown(chat)).toStrictEqual([
      ['Unde?', 'Aici.'],
      ['Când?', null],
    ]);
    await last(chat.asked).answer();
    expect(shown(chat)).toStrictEqual([
      ['Unde?', 'Aici.'],
      ['Când?', 'Luni.'],
    ]);
    expect(shown(reloaded(chat))).toStrictEqual(shown(chat));
  });

  it('leaves it before a later question that has no answer either, as when the page is loaded again', async () => {
    const chat = openChat();
    chat.conversation.ask('Când?');
    await last(chat.asked).fail('unavailable');
    chat.conversation.ask('Unde?');
    await last(chat.asked).fail('unavailable');
    retryFirst(chat);
    await last(chat.asked).answer();
    expect(shown(chat)).toStrictEqual([
      ['Când?', 'Luni.'],
      ['Unde?', 'unavailable'],
    ]);
    expect(shown(reloaded(chat))).toStrictEqual(shown(chat));
  });

  it('gives it its old place when the server had answered it, although nobody heard of it', async () => {
    const chat = await passedOver();
    const { id, question } = must(chat.asked[0]);
    chat.server.turns.unshift({ ...TURN, id, question });
    retryFirst(chat);
    chat.moves.length = 0;
    await last(chat.asked).answer();
    expect(shown(chat)).toStrictEqual([
      ['Când?', 'Luni.'],
      ['Unde?', 'Aici.'],
    ]);
    expect(shown(reloaded(chat))).toStrictEqual(shown(chat));
    // It is still the one that the visitor reads.
    expect(chat.moves).toStrictEqual(['show', 'recover focus', 'show']);
  });

  it('leaves it at the end when the server does not say where it is', async () => {
    const chat = await passedOver();
    retryFirst(chat);
    chat.server.isDown = true;
    await last(chat.asked).answer();
    expect(shown(chat)).toStrictEqual([
      ['Unde?', 'Aici.'],
      ['Când?', 'Luni.'],
    ]);
  });

  it('does not bring it back after the visitor started over', async () => {
    const chat = await passedOver();
    retryFirst(chat);
    chat.conversation.startOver();
    await last(chat.asked).answer();
    await settled();
    expect(shown(chat)).toStrictEqual([]);
  });
});
