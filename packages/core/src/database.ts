import type { AiKeyStore } from './ai/ai-key-store.ts';
import type { AlertStore } from './alerts/alert-store.ts';
import type { AuditStore } from './audit/audit.ts';
import type { BackupStore } from './backup/backup-store.ts';
import type { JobStore } from './backup/job-store.ts';
import type { ChatStore } from './chat/chat-store.ts';
import type { ChoreStore } from './chores/chore-store.ts';
import type { TextStore } from './knowledge/text-store.ts';
import type { VectorStore } from './knowledge/vector-store.ts';
import type { LookFileStore } from './look/look-files.ts';
import type { MoneyStore } from './money/money.ts';
import type { UsageStore } from './money/usage.ts';
import type { PeopleStore } from './people/people-store.ts';
import type { SignInStore } from './people/sign-in-store.ts';
import type { SiteStore } from './site/site-store.ts';
import type { TraceStore } from './trace/trace.ts';
import type { RoundStore } from './website/round-store.ts';
import type { WebsiteStore } from './website/website-store.ts';

/**
 * Everything that is stored for one workspace, by area. Each part of the product gets only the areas that it needs.
 * Every operation is all or nothing. One that is refused throws one of the errors in `shared/errors.ts`.
 */
export interface Database {
  sites: SiteStore;
  lookFiles: LookFileStore;
  texts: TextStore;
  vectors: VectorStore;
  websites: WebsiteStore;
  rounds: RoundStore;
  chats: ChatStore;
  money: MoneyStore;
  usage: UsageStore;
  aiKeys: AiKeyStore;
  people: PeopleStore;
  signIn: SignInStore;
  audit: AuditStore;
  traces: TraceStore;
  backup: BackupStore;
  jobs: JobStore;
  chores: ChoreStore;
  alerts: AlertStore;
}
