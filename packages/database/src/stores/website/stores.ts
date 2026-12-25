import type { Database } from '@website-assistant/core';
import type { Sql } from '../../sql.ts';
import { createRoundStore } from './rounds.ts';
import { createWebsiteStore } from './websites.ts';

export function createWebsiteStores(
  db: Sql,
  workspace: string,
): Pick<Database, 'websites' | 'rounds'> {
  return {
    websites: createWebsiteStore(db, workspace),
    rounds: createRoundStore(db, workspace),
  };
}
