// How often the search finds what an answer needs, by words and by meaning: pnpm search --set practice
// The model for the meaning runs at Workers AI and needs `wrangler login`. It takes a small part of what is free each day.
import path from 'node:path';
import { workersAiEmbedder } from '@website-assistant/cloudflare/embedder';
import type { Embedder } from '@website-assistant/core';
import { getPlatformProxy } from 'wrangler';
import { isGood, LIMITS } from '../src/limits.ts';
import { recallOf } from '../src/recall.ts';
import { asPercent, intervalOf } from '../src/share.ts';
import { loadSites, readOptions, start } from './options.ts';

interface WorkersAi {
  run: (model: string, input: object) => Promise<unknown>;
}

await start(async () => {
  const { set, site } = readOptions();
  const sites = await loadSites({ set, site });
  // The final sites stand among all others. The practice sites do not need them.
  const others = await Promise.all(
    (set === 'final' ? (['practice', 'final'] as const) : (['practice'] as const)).map(
      async (one) => loadSites({ set: one, site: [] }),
    ),
  );
  const { env, dispose } = await getPlatformProxy<{ AI: WorkersAi }>({
    configPath: path.join(import.meta.dirname, 'wrangler.jsonc'),
  });
  const ways: [string, Embedder | null][] = [
    ['by words', null],
    // A signal to stop cannot travel from here to Cloudflare.
    ['by meaning', workersAiEmbedder({ run: async (model, input) => env.AI.run(model, input) })],
  ];
  try {
    for (const [name, embedder] of ways) {
      for (const { lang, share, missed } of await recallOf(sites, others.flat(), embedder)) {
        const [low, high] = intervalOf(share);
        const check = { name, wants: 'at least', limit: LIMITS.found, result: share } as const;
        console.log(
          `${isGood(check) ? 'PASS' : 'FAIL'} ${name}, ${lang}: ${share.of} of ${share.all}`,
          `(${asPercent(low)} to ${asPercent(high)}).`,
          set === 'practice' ? `Missed: ${missed.join(', ')}` : '',
        );
      }
    }
  } finally {
    await dispose();
  }
});
