// What the server and the browser would give to the chat, for a look that is only shown.
import type { Locale, PublicSite, TurnView } from '@website-assistant/core';
import type { Requests } from '../connection/requests.ts';
import { openMemoryStorage, type TabStorage } from '../storage.ts';

const THINKING_MS = 900;
const SAMPLES: Record<Locale, Pick<TurnView, 'question' | 'text'> & { source: string }> = {
  ro: {
    question: 'Care este programul?',
    text: 'Suntem deschiși de luni până vineri, între 9:00 și 17:00. Sâmbăta și duminica este închis.',
    source: 'Program și contact',
  },
  en: {
    question: 'When are you open?',
    text: 'We are open from Monday to Friday, from 9:00 to 17:00. We are closed at weekends.',
    source: 'Opening hours and contact',
  },
};

export function sampleRequests(shown: () => { site: PublicSite; isNew: boolean }): Requests {
  function turnOf(id: string, question?: string): TurnView {
    const { source, ...sample } = SAMPLES[shown().site.locale];
    return {
      id,
      question: question ?? sample.question,
      text: sample.text,
      outcome: 'answered',
      sources: [{ title: source, url: `${location.origin}/` }],
      helpful: null,
    };
  }

  return {
    site: async () => shown().site,
    open: async () => 'sample',
    history: async () => (shown().isNew ? [] : [turnOf('sample')]),
    async ask(_token, { id, question }) {
      await new Promise((resolve) => {
        setTimeout(resolve, THINKING_MS);
      });
      return turnOf(id, question);
    },
    rate: nothing,
    remove: nothing,
  };
}

/** Nothing of it stays in the browser. The chat starts with the conversation of the samples. */
export function sampleStorage(site: string): TabStorage {
  const storage = openMemoryStorage();
  storage.keepList(`tokens:${site}`, ['sample']);
  return storage;
}

async function nothing(): Promise<void> {
  await Promise.resolve();
}
