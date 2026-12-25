import { describe, expect, it, vi } from 'vitest';
import { languageOf } from '../src/chat/language.ts';
import { chatAsText } from '../src/chat/save-chat.ts';
import { SITE, TURN } from './browser.ts';

describe(chatAsText, () => {
  it('has all that the visitor sees: questions, answers, sources and contacts', () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 2, 9, 5) });
    const sources = [
      { title: 'Program', url: 'https://site.test/program' },
      { title: 'Prețuri', url: null },
    ];
    const answer = { ...TURN, question: 'Când?', text: 'Zilnic.', sources };
    const fallback = { ...TURN, outcome: 'fallback' as const, text: null, sources: [] };
    const hello = { ...fallback, outcome: 'small_talk' as const };
    const turns = [
      { id: 'a', question: 'Când?', answer, problem: null },
      { id: 'b', question: 'De ce?', answer: fallback, problem: null },
      { id: 'c', question: 'Cum?', answer: null, problem: 'offline' as const },
      { id: 'd', question: 'Unde?', answer: null, problem: 'cancelled' as const },
      { id: 'e', question: 'Bună!', answer: hello, problem: null },
    ];
    const contacts = [
      { label: 'Sună-ne', href: 'tel:+40 268 123 456' },
      { label: 'Scrie-ne', href: 'mailto:atelier@site.test' },
      { label: 'Formular', href: 'https://site.test/contact' },
    ];
    const language = languageOf(SITE, 'ro');
    expect(chatAsText({ name: 'Atelier', contacts }, turns, language)).toBe(`Atelier
Conversație cu asistentul AI, descărcată pe 2 ianuarie 2027 la 09:05

Tu: Când?
Asistent AI: Zilnic.
Surse:
Program: https://site.test/program
Prețuri

Tu: De ce?
Asistent AI: ${language.texts.fallback}
Contact:
Sună-ne: +40 268 123 456
Scrie-ne: atelier@site.test
Formular: https://site.test/contact

Tu: Cum?
Asistent AI: Nu ai conexiune la internet.
Contact:
Sună-ne: +40 268 123 456
Scrie-ne: atelier@site.test
Formular: https://site.test/contact

Tu: Unde?
Asistent AI: Ai renunțat la întrebarea asta.

Tu: Bună!
Asistent AI: Bună! Cu ce te ajut?
`);
    vi.useRealTimers();
  });
});
