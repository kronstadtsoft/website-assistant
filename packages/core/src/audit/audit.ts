// Who changed what in the panel, and when. It holds names and identifiers, never the content.
import type { Person } from '../people/roles.ts';
import type { Cursor, Page } from '../shared/page.ts';

export const AUDIT_ACTIONS = [
  'site.created',
  'site.saved',
  'site.on',
  'site.off',
  'site.deleted',
  'ai-key.added',
  'ai-key.removed',
  'text.created',
  'text.saved',
  'text.published',
  'text.withdrawn',
  'website.saved',
  'website.removed',
  'website.read',
  'conversation.deleted',
  'conversations.exported',
  'backup.requested',
  'restore.started',
  'restore.stopped',
  'person.invited',
  'person.role',
  'person.reset',
  'person.removed',
  'self.joined',
  'self.signed-in',
  'self.device-linked',
  'self.passkey-removed',
  'self.alerts',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

/** Names as they were then, because whoever or whatever it was may be gone when somebody reads this. */
interface Named {
  id: string;
  name: string;
}

export interface AuditEntry {
  id: string;
  at: number;
  person: Named;
  action: AuditAction;
  /** What was changed. */
  target: Named | null;
  /** A version number or a role. */
  detail: string | null;
}

/**
 * One attempt of a person to change something. A store carries it out only while the person still has the same access,
 * and writes it down in the same step. If it is refused, nothing is changed and nothing is written down.
 */
export interface Act {
  /** New for every attempt. */
  id: string;
  at: number;
  person: Person;
}

export interface AuditStore {
  /** The newest first. */
  list: (before: Cursor | null, limit: number) => Promise<Page<AuditEntry>>;
  /** Returns how many were deleted. */
  expire: (before: number) => Promise<number>;
}
