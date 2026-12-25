// A model of Workers AI that turns texts into vectors, for the search by meaning. It runs inside Cloudflare, but not
// always in Europe.
import type { Embedder } from '@website-assistant/core';
import { z } from 'zod';

/** It knows a hundred languages, Romanian too. */
const MODEL = '@cf/baai/bge-m3';
/** How many numbers a vector of it has. */
const NUMBERS = 1024;
/** What one request takes. The letters are fewer than its tokens allow. */
const MOST_TEXTS = 100;
const MOST_LETTERS = 60_000;

/** What it needs of the binding. */
export interface WorkersAi {
  run: (
    model: string,
    input: { text: string[]; truncate_inputs: boolean },
    options: { signal: AbortSignal },
  ) => Promise<unknown>;
}

const Reply = z.object({ data: z.array(z.array(z.number()).length(NUMBERS)) });

export function workersAiEmbedder(ai: WorkersAi): Embedder {
  return {
    model: MODEL,
    async embed(texts, within) {
      const vectors: number[][] = [];
      await inTime(within, async (signal) => {
        for (const some of requestsOf(texts)) {
          signal.throwIfAborted();
          const input = { text: some, truncate_inputs: true };
          const { data } = Reply.parse(await ai.run(MODEL, input, { signal }));
          if (data.length !== some.length) {
            throw new Error('not one vector for each text');
          }
          vectors.push(...data);
        }
      });
      return vectors;
    },
  };
}

/** Fails when the time is over, because it is not written anywhere that the binding stops then. */
async function inTime(within: number, work: (signal: AbortSignal) => Promise<void>): Promise<void> {
  const tooSlow = new Error('too slow');
  if (within <= 0) {
    throw tooSlow;
  }
  const control = new AbortController();
  const { promise: givenUp, reject } = Promise.withResolvers<never>();
  const timer = setTimeout(() => {
    control.abort(tooSlow);
    reject(tooSlow);
  }, within);
  try {
    await Promise.race([work(control.signal), givenUp]);
  } finally {
    clearTimeout(timer);
  }
}

function requestsOf(texts: string[]): string[][] {
  const requests: string[][] = [];
  let letters = 0;
  for (const text of texts) {
    letters += text.length;
    const last = requests.at(-1);
    if (last && last.length < MOST_TEXTS && letters <= MOST_LETTERS) {
      last.push(text);
    } else {
      requests.push([text]);
      letters = text.length;
    }
  }
  return requests;
}
