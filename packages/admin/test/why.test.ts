import type { CheckedSentence, DecisionRecord, Turn } from '@website-assistant/core';
import { sampleRecord } from '@website-assistant/core/testing';
import { UNCONFIRMED } from '@website-assistant/core/values';
import { describe, expect, it } from 'vitest';
import { words } from '../src/messages/messages.ts';
import { drawn } from './drawn.tsx';

const EXACT = 'Duminica este închis.\n\nDe sărbători:\n- sună înainte.';
const PRICES = { kind: 'text' as const, textId: 'a', revision: 2, title: 'Prețuri' };
const TURN: Turn = {
  id: 't',
  conversation: 'c',
  question: 'Cât costă?',
  answer: 'Costă 50 de lei.',
  outcome: 'answered',
  sources: [],
  record: null,
  helpful: null,
  startedAt: 0,
};

/** The page of a conversation with one question, which was answered like this. */
async function answeredWith(
  record: Pick<DecisionRecord, 'paragraphs' | 'sentences'>,
): Promise<string> {
  const conversation = { id: 'c', site: 'shop', locale: 'ro', startedAt: 0, expiresAt: 0 };
  const turns = [{ ...TURN, record: sampleRecord({ sources: [PRICES], ...record }) }];
  const answer = { conversation, turns };
  const { html } = await drawn('/sites/shop/conversations/c', [['conversation', 'c'], answer]);
  return html;
}

function sentence(from: number[], more: Partial<CheckedSentence> = {}): CheckedSentence {
  return { text: 'Costă atât.', from, check: 'passed', problem: '', ...more };
}

describe('why the assistant answered as it did', () => {
  it('says under which heading a paragraph stands, so that equal prices can be told apart', async () => {
    const paragraphs = ['Vara', 'Iarna'].map((season) => ({
      textId: 'a',
      about: `Prețuri > ${season}`,
      words: '50 de lei',
    }));
    const html = await answeredWith({ paragraphs, sentences: [sentence([0]), sentence([1])] });
    expect(html).toContain('<p>Prețuri &gt; Vara</p><blockquote>50 de lei</blockquote>');
    expect(html).toContain('<p>Prețuri &gt; Iarna</p><blockquote>50 de lei</blockquote>');
  });

  it('names a text once when a paragraph has no heading of its own, and the contacts never', async () => {
    const paragraphs = [
      { textId: 'a', about: 'Prețuri', words: '50 de lei' },
      { textId: null, about: 'Atelier', words: 'Telefon: 0700 000 011' },
    ];
    const html = await answeredWith({ paragraphs, sentences: [sentence([0, 1])] });
    expect(html).toContain('<figure><blockquote>50 de lei</blockquote>');
    expect(html).toContain('<figure><blockquote>Telefon: 0700 000 011</blockquote>');
    expect(html).toContain(words.conversations.fromContacts);
  });

  it('says what stands in place of a contact that nobody has confirmed', async () => {
    const legend = words.conversations.hidden(UNCONFIRMED);
    const read = { textId: 'a', about: 'Prețuri' };
    const sentences = [sentence([0])];
    const [shown, marked] = await Promise.all(
      ['Sunați-ne.', `Sunați la ${UNCONFIRMED}.`].map(async (said) =>
        answeredWith({ paragraphs: [{ ...read, words: said }], sentences }),
      ),
    );
    expect(shown).not.toContain(legend);
    expect(marked).toContain(legend);
  });

  it('keeps the lines of a text that is shown word for word', async () => {
    const paragraphs = [{ textId: 'a', about: 'Prețuri', words: 'Duminica este închis.' }];
    const sentences = [sentence([0], { check: 'exact', text: EXACT })];
    const html = await answeredWith({ paragraphs, sentences });
    expect(html).toContain(`<p class="long">${EXACT}</p>`);
  });
});
