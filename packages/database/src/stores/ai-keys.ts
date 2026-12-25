import {
  type AiKeyStore,
  PROVIDER_NAMES,
  PROVIDERS,
  type Provider,
  REGIONS,
} from '@website-assistant/core';
import { z } from 'zod';
import { refuseUnless, unchanged } from '../guard.ts';
import { all, insertInto, type Sql, sql, write } from '../sql.ts';
import { acting } from './act.ts';

const ProviderName = z.enum(PROVIDERS);
const RegionName = z.enum(REGIONS);

export function createAiKeyStore(db: Sql, workspace: string): AiKeyStore {
  const keys = sql`ai_key where workspace = ${workspace}`;
  return {
    async list() {
      const rows = await all(
        db,
        sql`select provider, ending, region, author, added_at from ${keys} order by provider`,
      );
      return rows.map((row) => ({
        provider: ProviderName.parse(row.text('provider')),
        ending: row.text('ending'),
        region: RegionName.parse(row.text('region')),
        author: row.text('author'),
        addedAt: row.number('added_at'),
      }));
    },

    async sealed() {
      const rows = await all(db, sql`select provider, sealed from ${keys}`);
      return Object.fromEntries(rows.map((row) => [row.text('provider'), row.text('sealed')]));
    },

    async save(act, { provider, ending, region, sealed, expected }) {
      const old = sql`${keys} and provider = ${provider}`;
      await write(
        db,
        ...acting(workspace, act, { action: 'ai-key.added', target: named(provider) }),
        refuseUnless(
          expected === null
            ? sql`not exists (select 1 from ${old})`
            : sql`exists (select 1 from ${old} and added_at = ${expected})`,
          'changed',
        ),
        sql`delete from ${old}`,
        insertInto('ai_key', {
          workspace,
          provider,
          sealed,
          ending,
          region,
          author: act.person.name,
          added_at: act.at,
        }),
      );
    },

    async remove(act, provider, expected) {
      const old = sql`${keys} and provider = ${provider}`;
      await write(
        db,
        ...acting(workspace, act, { action: 'ai-key.removed', target: named(provider) }),
        ...unchanged(old, sql`added_at = ${expected}`),
        sql`delete from ${old}`,
      );
    },
  };
}

function named(provider: Provider): { id: string; name: string } {
  return { id: provider, name: PROVIDER_NAMES[provider] };
}
