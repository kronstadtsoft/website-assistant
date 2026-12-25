// Everything behind the panel and the timer, over the parts that a platform gives.
import { createKeyring } from './ai/keyring.ts';
import type { AiProviders } from './ai/providers.ts';
import { createAlerts } from './alerts/alerts.ts';
import type { Notifiers } from './alerts/notifier.ts';
import type { Answerer } from './answer/answerer.ts';
import { type Backups, createBackups } from './backup/backups.ts';
import { createDeletions } from './backup/deletions.ts';
import { createVault } from './backup/vault.ts';
import { type Chores, createChores } from './chores/chores.ts';
import type { Database } from './database.ts';
import type { Learner } from './knowledge/learner.ts';
import type { Person } from './people/roles.ts';
import type { BlobStore } from './shared/blobs.ts';
import type { Ids } from './shared/secrets.ts';
import type { Clock } from './shared/time.ts';
import { createStaff, type Staff } from './staff/staff.ts';
import { createWebsites } from './website/reading.ts';
import type { WebReader } from './website/web-reader.ts';

export interface BackOfficeParts {
  database: Database;
  files: {
    backups: BlobStore;
    /** Which chats were deleted. The chat writes there too, so it is apart from the backups. */
    deleted: BlobStore;
  };
  /** Encrypts the backups. Whoever loses it loses them. */
  backupKey: string;
  providers: AiProviders;
  /** Encrypts the keys of the AI providers. Whoever loses it must enter them again. */
  secretsKey: string;
  /** The same as for visitors, so that staff can try a question. */
  answerer: Answerer;
  /** Prepares the search by meaning. Null when that goes by words only. */
  learner: Learner | null;
  notifiers: Notifiers;
  /** Reads the pages of the websites. */
  reader: WebReader;
  /** Where the panel is, such as https://panel.example.com. For the links in alerts. */
  panel: string;
  clock: Clock;
  ids: Ids;
}

export interface BackOffice {
  staffFor: (person: Person) => Staff;
  backups: Backups;
  chores: Chores;
}

export function createBackOffice(office: BackOfficeParts): BackOffice {
  const { files, backupKey, secretsKey, notifiers, reader, panel, ...parts } = office;
  const deletions = createDeletions(files.deleted);
  const vault = createVault(files.backups, backupKey);
  const backups = createBackups({ ...parts, deletions, vault });
  const { aiKeys } = parts.database;
  const keyring = createKeyring({ aiKeys, providers: parts.providers, secret: secretsKey });
  const alerts = createAlerts({ ...parts, ...parts.database, keyring, notifiers, panel });
  const websites = createWebsites({ ...parts, ...parts.database, reader });
  const deps = { ...parts, deletions, backups, keyring, alerts, websites };
  return {
    staffFor: (person) => createStaff(deps, person),
    backups,
    chores: createChores(deps),
  };
}
