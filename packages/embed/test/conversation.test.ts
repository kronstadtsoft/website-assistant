import type { TurnView } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createConversation } from '../src/chat/conversation.ts';
import type { Problem } from '../src/connection/problem.ts';
import { stubStorage } from './browser.ts';
import { last, openChat, settled, shown, type TestChat } from './chat.ts';

async function answered(question = 'Când?'): Promise<TestChat> {
  const chat = openChat();
  chat.conversation.ask(question);
  await last(chat.asked).answer();
  return chat;
}

describe(createConversation, () => {
  let kept: Map<string, string>;

  beforeEach(() => {
    kept = stubStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('asking', () => {
    it('shows the question at once and the answer when it comes', async () => {
      const chat = openChat();
      chat.conversation.write(' Când? ');
      chat.conversation.send();
      expect(shown(chat)).toStrictEqual([['Când?', null]]);
      expect(chat.conversation.state()).toMatchObject({ isBusy: true, draft: '' });
      await last(chat.asked).answer();
      expect(shown(chat)).toStrictEqual([['Când?', 'Luni.']]);
      expect(chat.conversation.state().isBusy).toBe(false);
    });

    it('shows the question as the server keeps it', async () => {
      const chat = openChat();
      chat.conversation.ask('Sună 0722');
      await last(chat.asked).answer({ question: 'Sună [phone]' });
      expect(shown(chat)).toStrictEqual([['Sună [phone]', 'Luni.']]);
    });

    it.each([
      ['an empty question', '  '],
      ['a question that is too long', 'x'.repeat(21)],
    ])('does not send %s', (_case, text) => {
      const chat = openChat();
      expect(chat.conversation.ask(text)).toBe(false);
      expect(chat.asked).toStrictEqual([]);
      expect(shown(chat)).toStrictEqual([]);
    });

    it('takes one question at a time', async () => {
      const chat = openChat();
      expect(chat.conversation.ask('Când?')).toBe(true);
      expect(chat.conversation.ask('Unde?')).toBe(false);
      expect(chat.asked).toHaveLength(1);
      await last(chat.asked).answer();
      chat.conversation.ask('Unde?');
      expect(chat.asked).toHaveLength(2);
    });

    it('does not wipe what is half written when the visitor presses a suggestion', () => {
      const { conversation } = openChat();
      conversation.write('Cât cos');
      conversation.ask('Când?');
      expect(conversation.state().draft).toBe('Cât cos');
    });

    it('asks what the page says, or keeps it in the field while another answer is on its way', () => {
      const { conversation, asked } = openChat();
      conversation.askFromPage('Când?');
      // Somebody pressed the button twice.
      conversation.askFromPage('Când?');
      expect(asked).toHaveLength(1);
      expect(conversation.state().draft).toBe('');
      conversation.askFromPage('Unde?');
      expect(conversation.state().draft).toBe('Unde?');
      conversation.askFromPage('Cât?');
      expect(conversation.state().draft).toBe('Unde?');
    });

    it('can cancel, and send the same question again', async () => {
      const chat = openChat();
      chat.conversation.ask('Când?');
      chat.conversation.cancel();
      await settled();
      expect(shown(chat)).toStrictEqual([['Când?', 'cancelled']]);
      chat.conversation.retry(last(chat.conversation.state().turns));
      expect(shown(chat)).toStrictEqual([['Când?', null]]);
      await last(chat.asked).answer();
      expect(shown(chat)).toStrictEqual([['Când?', 'Luni.']]);
      expect(new Set(chat.asked.map(({ id }) => id)).size).toBe(1);
    });

    it('does not send a question again while another one is being answered', async () => {
      const chat = openChat();
      chat.conversation.ask('Când?');
      await last(chat.asked).fail('offline');
      const [failed] = chat.conversation.state().turns;
      chat.conversation.ask('Unde?');
      chat.conversation.retry(must(failed));
      expect(chat.asked).toHaveLength(2);
      expect(shown(chat)).toStrictEqual([
        ['Când?', 'offline'],
        ['Unde?', null],
      ]);
    });
  });

  describe('what a screen reader says', () => {
    it('says that it is searching', () => {
      const { conversation } = openChat();
      conversation.ask('Când?');
      expect(conversation.state().spoken).toBe('Caut în informațiile de pe site…');
    });

    it.each<[string, Partial<TurnView>]>([
      ['Luni.', {}],
      ['Bună! Cu ce te ajut?', { outcome: 'small_talk', text: null }],
      ['Nu știu.', { outcome: 'fallback', text: null }],
      ['Nu știu.', { outcome: 'off_topic', text: null }],
      ['Nu știu.', { outcome: 'failed', text: null }],
    ])('says "%s" for %o', async (words, changes) => {
      const { conversation, asked } = openChat();
      conversation.ask('Când?');
      await last(asked).answer(changes);
      expect(conversation.state().spoken).toBe(words);
    });

    it.each<[Problem, string]>([
      ['offline', 'Nu ai conexiune la internet.'],
      ['cancelled', 'Ai renunțat la întrebarea asta.'],
      ['deleted', 'Conversația a fost ștearsă înainte să vină răspunsul.'],
      [
        'too many',
        'Ai trimis multe întrebări într-un timp scurt. Încearcă din nou peste un minut.',
      ],
      ['too long', 'Asistentul nu poate răspunde acum.'],
      ['unavailable', 'Asistentul nu poate răspunde acum.'],
    ])('explains "%s"', async (problem, words) => {
      const { conversation, asked } = openChat();
      conversation.ask('Când?');
      await last(asked).fail(problem);
      expect(conversation.state().spoken).toBe(words);
    });

    it('does not repeat itself in another language', async () => {
      const { conversation } = await answered();
      conversation.speak('en');
      expect(conversation.state().spoken).toBe('Luni.');
    });
  });

  describe('an answer out of view', () => {
    it('goes to the top for who stayed with the question', async () => {
      const { conversation, moves } = await answered();
      expect(conversation.state().below).toBeNull();
      expect(moves).toStrictEqual(['leave', 'follow', 'show', 'recover focus']);
    });

    it('waits below for who scrolled away', async () => {
      const { conversation, asked, moves, visitor } = openChat();
      conversation.ask('Când?');
      visitor.isFollowing = false;
      await last(asked).answer();
      expect(conversation.state().below).toBe(last(asked).id);
      expect(moves).toStrictEqual(['leave', 'follow', 'recover focus']);
      conversation.showBelow();
      expect(conversation.state().below).toBeNull();
      expect(moves).toStrictEqual(['leave', 'follow', 'recover focus', 'show', 'recover focus']);
    });

    it('is no longer announced after the visitor scrolls to it', async () => {
      const { conversation, asked, visitor } = openChat();
      conversation.ask('Când?');
      visitor.isFollowing = false;
      await last(asked).answer();
      visitor.scrolls();
      expect(conversation.state().below).toBe(last(asked).id);
      visitor.isInView = true;
      visitor.scrolls();
      expect(conversation.state().below).toBeNull();
    });

    it('is forgotten with its conversation', async () => {
      const { conversation, asked, visitor } = openChat();
      conversation.ask('Când?');
      visitor.isFollowing = false;
      await last(asked).answer();
      conversation.startOver();
      expect(conversation.state().below).toBeNull();
    });
  });

  describe('rating', () => {
    it('shows the rating at once', async () => {
      const { conversation } = await answered();
      const rated = conversation.rate(last(conversation.state().turns), true);
      expect(last(conversation.state().turns).answer?.helpful).toBe(true);
      await rated;
      expect(last(conversation.state().turns).answer?.helpful).toBe(true);
    });

    it('takes it back when the server did not get it', async () => {
      const { conversation, server } = await answered();
      server.isDown = true;
      await conversation.rate(last(conversation.state().turns), true);
      expect(last(conversation.state().turns).answer?.helpful).toBeNull();
    });

    it('brings the last opinion to the server, one request at a time', async () => {
      const { conversation, ratings } = await answered();
      const [turn] = conversation.state().turns;
      const first = conversation.rate(must(turn), true);
      await conversation.rate(must(turn), null);
      await conversation.rate(must(turn), false);
      expect(ratings).toStrictEqual([true]);
      await first;
      expect(ratings).toStrictEqual([true, false]);
      expect(last(conversation.state().turns).answer?.helpful).toBe(false);
    });
  });

  describe('starting over and deleting', () => {
    it('starts over, and can still delete the conversation from before', async () => {
      const chat = await answered();
      chat.conversation.openMenu(true);
      chat.conversation.startOver();
      expect(shown(chat)).toStrictEqual([]);
      expect(chat.conversation.state()).toMatchObject({
        isMenuOpen: false,
        canRemove: { current: false, previous: true },
      });
      await chat.conversation.remove('previous');
      expect(chat.held.previous).toBe(false);
      expect(chat.conversation.state()).toMatchObject({
        spoken: 'Conversațiile anterioare au fost șterse.',
        canRemove: { current: false, previous: false },
      });
    });

    it('deletes the conversation after asking', async () => {
      const chat = await answered();
      chat.conversation.openMenu(true);
      chat.conversation.openRemoval();
      expect(chat.conversation.state()).toMatchObject({ isMenuOpen: false, isRemovalOpen: true });
      await chat.conversation.remove('current');
      expect(shown(chat)).toStrictEqual([]);
      expect(chat.held.current).toBe(false);
      expect(chat.conversation.state()).toMatchObject({
        isRemovalOpen: false,
        spoken: 'Conversația a fost ștearsă.',
      });
    });

    it('keeps everything and says so when deleting fails', async () => {
      const chat = await answered();
      chat.server.isDown = true;
      chat.conversation.openRemoval();
      await chat.conversation.remove('current');
      expect(shown(chat)).toStrictEqual([['Când?', 'Luni.']]);
      expect(chat.conversation.state()).toMatchObject({
        isRemovalOpen: true,
        notRemoved: 'current',
      });
      chat.conversation.startOver();
      expect(chat.conversation.state().notRemoved).toBeNull();
    });

    it('cancels a question that is on its way when the conversation is deleted', async () => {
      const chat = openChat();
      chat.conversation.ask('Când?');
      await chat.conversation.remove('current');
      await settled();
      expect(shown(chat)).toStrictEqual([]);
      expect(chat.conversation.state().isBusy).toBe(false);
    });

    it('begins nothing else until the conversation is deleted', async () => {
      const chat = await answered();
      chat.conversation.openRemoval();
      const removed = chat.conversation.remove('current');
      expect(chat.conversation.state()).toMatchObject({ isBusy: true, isRemoving: true });
      chat.conversation.ask('Unde?');
      chat.conversation.startOver();
      expect(chat.conversation.goBack()).toBe(true);
      expect(shown(chat)).toStrictEqual([['Când?', 'Luni.']]);
      await removed;
      expect(chat.asked).toHaveLength(1);
      expect(shown(chat)).toStrictEqual([]);
      expect(chat.conversation.state().isBusy).toBe(false);
    });

    it('waits on for an answer when the conversation from before is deleted', async () => {
      const chat = await answered();
      chat.conversation.startOver();
      chat.conversation.ask('Unde?');
      await chat.conversation.remove('previous');
      const [, second] = chat.asked;
      await must(second).answer({ text: 'Aici.' });
      expect(shown(chat)).toStrictEqual([['Unde?', 'Aici.']]);
    });
  });

  describe('going back', () => {
    it('closes the menu or the question about deleting, and then has nothing left to close', () => {
      const { conversation, moves } = openChat();
      conversation.openMenu(true);
      expect(conversation.goBack()).toBe(true);
      conversation.openRemoval();
      expect(conversation.goBack()).toBe(true);
      expect(conversation.state()).toMatchObject({ isMenuOpen: false, isRemovalOpen: false });
      expect(conversation.goBack()).toBe(false);
      expect(moves).toStrictEqual(['focus menu', 'focus menu']);
    });

    it('keeps the language that the visitor chose', () => {
      const { conversation } = openChat();
      conversation.openMenu(true);
      conversation.speak('en');
      expect(conversation.state()).toMatchObject({ locale: 'en', isMenuOpen: false });
      expect(kept.get('lang')).toBe('en');
    });
  });
});
