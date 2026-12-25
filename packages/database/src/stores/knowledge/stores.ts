import type { Database } from '@website-assistant/core';
import type { Sql } from '../../sql.ts';
import { createTextStore } from './texts.ts';
import { createVectorStore } from './vectors.ts';

export function createKnowledgeStores(
  db: Sql,
  workspace: string,
): Pick<Database, 'texts' | 'vectors'> {
  return { texts: createTextStore(db, workspace), vectors: createVectorStore(db, workspace) };
}
