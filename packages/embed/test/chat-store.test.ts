import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createChatStore } from '../src/chat/chat-store.ts';
import { stubStorage, TURN } from './browser.ts';
import { last, openChat, shown } from './chat.ts';

/** Every chat that opens after the first one is the same page, loaded again. */
describe(createChatStore, () => {
  let kept: Map<string, string>;

  beforeEach(() => {
    kept = stubStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows what the server and the tab remember', async () => {
    const chat = openChat();
    chat.conversation.ask('Când?');
    await last(chat.asked).fail('offline');
    chat.conversation.write('Unde');
    const again = openChat([{ ...TURN, id: 'before', question: 'Cine?', text: 'Ana.' }]);
    expect(shown(again)).toStrictEqual([
      ['Cine?', 'Ana.'],
      ['Când?', 'offline'],
    ]);
    expect(again.conversation.state().draft).toBe('Unde');
    void again.conversation.resume();
    expect(again.asked).toStrictEqual([]);
  });

  it('sends again the question that was cut off', async () => {
    openChat().conversation.ask('Când?');
    const again = openChat();
    void again.conversation.resume();
    expect(again.asked).toMatchObject([{ question: 'Când?' }]);
    await last(again.asked).answer();
    expect(shown(again)).toStrictEqual([['Când?', 'Luni.']]);
    expect([...kept.keys()]).toStrictEqual([]);
  });

  it('sends once a question from right after the page was opened', () => {
    const chat = openChat();
    chat.conversation.ask('Când?');
    void chat.conversation.resume();
    expect(chat.asked).toHaveLength(1);
  });

  it('does not send a cut-off question after its conversation is gone', () => {
    openChat().conversation.ask('Când?');
    const again = openChat();
    again.conversation.startOver();
    void again.conversation.resume();
    expect(again.asked).toStrictEqual([]);
  });

  it('does not send a question again whose conversation was deleted on the server', () => {
    openChat().conversation.ask('Când?');
    const again = openChat([], { isOver: true });
    void again.conversation.resume();
    expect(again.asked).toStrictEqual([]);
    expect(shown(again)).toStrictEqual([['Când?', 'deleted']]);
  });

  it('does not ask again what the server has answered in the meantime', () => {
    const before = openChat();
    before.conversation.ask('Când?');
    const again = openChat([{ ...TURN, id: last(before.asked).id }]);
    void again.conversation.resume();
    expect(again.asked).toStrictEqual([]);
    expect(again.conversation.state().turns).toMatchObject([{ answer: { text: 'Luni.' } }]);
  });

  it.each([
    '[{"id":"a"',
    'null',
    '{}',
    '["a",7,null]',
    '[{"id":1,"question":"Când?","problem":null}]',
    '[{"id":"a","problem":null}]',
    '[{"id":"a","question":"Când?","problem":"new"}]',
    '[{"id":"a","question":"Când?"}]',
  ])('works when the tab holds %s', async (content) => {
    kept.set('open:shop', content);
    const chat = openChat();
    expect(shown(chat)).toStrictEqual([]);
    chat.conversation.ask('Când?');
    await last(chat.asked).answer();
    expect(shown(chat)).toStrictEqual([['Când?', 'Luni.']]);
  });

  it('still reads what the version before this one has kept', () => {
    kept.set('open:shop', '[{"id":"a","question":"Când?","turn":null,"problem":"cancelled"}]');
    expect(shown(openChat())).toStrictEqual([['Când?', 'cancelled']]);
  });
});
