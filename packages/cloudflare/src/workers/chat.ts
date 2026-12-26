// What visitors reach. It has its own address, apart from the panel, and nothing in it is for staff.
import { waitUntil } from 'cloudflare:workers';
import type { D1Database, R2Bucket, RateLimit } from '@cloudflare/workers-types';
import { createChatApi } from '@website-assistant/api';
import { createChat, createDeletions, systemClock, systemIds } from '@website-assistant/core';
import { type AiEnv, aiFrom } from '../platform/ai.ts';
import { networkOf, rateLimiter } from '../platform/limits.ts';
import { r2 } from '../platform/r2.ts';
import { serve } from '../platform/serve.ts';

interface Env extends AiEnv {
  DB: D1Database;
  /** What was deleted. The backups are in another bucket, which this Worker does not have. */
  DELETED: R2Bucket;
  ASSETS: Fetcher;
  PER_CHAT: RateLimit;
  PER_NETWORK: RateLimit;
  PER_OPENING: RateLimit;
}

const answer = serve<Env>('page', (env, { database, keep, failed }) => {
  const { chats, sites, lookFiles } = database;
  const { answerer } = aiFrom(env, database);
  const chat = createChat({
    chats,
    sites,
    lookFiles,
    deletions: createDeletions(r2(env.DELETED)),
    answerer,
    limiter: rateLimiter({
      conversation: env.PER_CHAT,
      network: env.PER_NETWORK,
      opening: env.PER_OPENING,
    }),
    trace: keep,
    clock: systemClock,
    ids: systemIds,
  });
  return createChatApi({
    chat,
    files: async (path) => env.ASSETS.fetch(new URL(path, 'https://assets.local')),
    networkOf,
    after: waitUntil,
    failed,
  });
});

export default {
  fetch: answer,
} satisfies ExportedHandler<Env>;
