import type { Database } from '@website-assistant/core';
import type { Sql } from './sql.ts';
import { createAiKeyStore } from './stores/ai-keys.ts';
import { createAlertStore } from './stores/alerts.ts';
import { createAuditStore } from './stores/audit.ts';
import { createBackupStore } from './stores/backup.ts';
import { createChatStore } from './stores/chats.ts';
import { createChoreStore } from './stores/chore-runs.ts';
import { createJobStore } from './stores/jobs.ts';
import { createKnowledgeStores } from './stores/knowledge/stores.ts';
import { createMoneyStore } from './stores/money.ts';
import { createPeopleStore } from './stores/people.ts';
import { createSignInStore } from './stores/sign-in/sign-in.ts';
import { createSiteStore } from './stores/sites.ts';
import { createTraceStore } from './stores/traces.ts';
import { createUsageStore } from './stores/usage.ts';
import { createWebsiteStores } from './stores/website/stores.ts';

/** Every query is limited to one workspace. */
export function createDatabase(db: Sql, workspace: string): Database {
  return {
    sites: createSiteStore(db, workspace),
    ...createKnowledgeStores(db, workspace),
    ...createWebsiteStores(db, workspace),
    chats: createChatStore(db, workspace),
    money: createMoneyStore(db, workspace),
    usage: createUsageStore(db, workspace),
    aiKeys: createAiKeyStore(db, workspace),
    people: createPeopleStore(db, workspace),
    signIn: createSignInStore(db, workspace),
    audit: createAuditStore(db, workspace),
    traces: createTraceStore(db, workspace),
    backup: createBackupStore(db, workspace),
    jobs: createJobStore(db, workspace),
    chores: createChoreStore(db, workspace),
    alerts: createAlertStore(db, workspace),
  };
}
