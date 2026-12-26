// What staff can see and do, by area. Every operation checks the role itself, so no caller can forget it.
import type { Keyring } from '../ai/keyring.ts';
import type { AiProviders } from '../ai/providers.ts';
import type { Alerts } from '../alerts/alerts.ts';
import type { Answerer } from '../answer/answerer.ts';
import type { Act, AuditEntry } from '../audit/audit.ts';
import type { Backups } from '../backup/backups.ts';
import type { Deletions } from '../backup/deletions.ts';
import type { Database } from '../database.ts';
import { may, type Person, type Right } from '../people/roles.ts';
import { RefusedError } from '../shared/errors.ts';
import type { Cursor, Page } from '../shared/page.ts';
import type { Ids } from '../shared/secrets.ts';
import type { Clock } from '../shared/time.ts';
import { PAGE_SIZE } from '../shared/values.ts';
import { type AiDesk, createAiDesk } from './ai-desk.ts';
import { type AlertDesk, createAlertDesk } from './alert-desk.ts';
import { type BackupDesk, createBackupDesk } from './backup-desk.ts';
import { type ConversationDesk, createConversationDesk } from './conversation-desk.ts';
import { createLookDesk, type LookDesk } from './look-desk.ts';
import { createPeopleDesk, type PeopleDesk } from './people-desk.ts';
import { createSiteDesk, type SiteDesk } from './site-desk.ts';
import { createTextDesk, type TextDesk } from './text-desk.ts';
import { createWebsiteDesk, type WebsiteDesk } from './website-desk.ts';

export interface StaffDeps {
  database: Database;
  backups: Backups;
  deletions: Deletions;
  providers: AiProviders;
  keyring: Keyring;
  answerer: Answerer;
  alerts: Alerts;
  clock: Clock;
  ids: Ids;
}

/** One signed-in person at work. */
export interface AtWork {
  person: Person;
  /** For looking at something. Refused as 'not allowed' when their role does not have the right. */
  need: (right: Right) => void;
  /** For changing something. The store checks again that nothing about the person has changed since. */
  act: (right: Right) => Act;
}

export interface Staff {
  person: Person;
  sites: SiteDesk;
  looks: LookDesk;
  texts: TextDesk;
  website: WebsiteDesk;
  conversations: ConversationDesk;
  people: PeopleDesk;
  ai: AiDesk;
  alerts: AlertDesk;
  backups: BackupDesk;
  /** Who changed what, the newest first. */
  audit: (before: Cursor | null) => Promise<Page<AuditEntry>>;
}

export function createStaff({ database, ...deps }: StaffDeps, person: Person): Staff {
  function need(right: Right): void {
    if (!may(person, right)) {
      throw new RefusedError('not allowed');
    }
  }
  const work: AtWork = {
    person,
    need,
    act(right) {
      need(right);
      return { id: deps.ids.id(), at: deps.clock.now(), person };
    },
  };
  return {
    person,
    sites: createSiteDesk({ ...database, ...deps }, work),
    looks: createLookDesk(database.lookFiles, work),
    texts: createTextDesk({ ...deps, database }, work),
    website: createWebsiteDesk({ websites: database.websites, clock: deps.clock }, work),
    conversations: createConversationDesk({ ...database, ...deps }, work),
    people: createPeopleDesk({ ...database, ...deps }, work),
    ai: createAiDesk({ ...database, ...deps }, work),
    alerts: createAlertDesk({ ...deps, database }, work),
    backups: createBackupDesk(deps.backups, work),
    async audit(before) {
      need('audit');
      return database.audit.list(before, PAGE_SIZE);
    },
  };
}
