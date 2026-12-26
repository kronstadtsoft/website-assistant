// The tables that a backup holds, in an order in which they can be loaded again: first what others refer to.
// Not in it: what lets somebody in (links, passkeys, sessions, the tokens of visitors), what is technical (traces, jobs, alerts), what is made again by itself (the pages of websites, what was learned about texts) and the keys of AI providers.
import type { Deleted } from '@website-assistant/core';

type Value = string | number | null;
export type Values = Record<string, Value>;

export interface Table {
  name: string;
  /** What tells the rows apart, and the order in which they are read. Part of `text` or `number` too. */
  key: string[];
  text: string[];
  number: string[];
  /**
   * The row that this one belongs to. It was read a moment earlier, so it can be missing,
   * or not know yet of the newest numbers that hang on it. Then this row is left out.
   */
  parent?: { table: string; column: string; knows?: 'latest' };
  /** A restore leaves out the other rows. */
  isWanted?: (row: Values, but: { deleted: Deleted; now: number }) => boolean;
  /** What a row becomes in a restore. */
  restored?: (row: Values) => Values;
  /** How many rows are read at once, where they are large. */
  rows?: number;
  /** An installation has rows of its own before a restore. Those that are loaded are marked until it has ended. */
  isShared?: true;
}

export const TABLES: readonly Table[] = [
  {
    name: 'site',
    key: ['id'],
    text: ['id'],
    number: ['version', 'latest', 'was_version', 'decided', 'created_at'],
    isWanted: ({ id }, { deleted }) => !deleted.sites.has(String(id)),
    restored: ({ version = null, was_version: before = null, ...row }) => ({
      ...row,
      version: null,
      was_version: version ?? before,
    }),
  },
  {
    name: 'site_version',
    key: ['site', 'number'],
    text: ['site', 'settings', 'with_look', 'author'],
    number: ['number', 'created_at'],
    parent: { table: 'site', column: 'site', knows: 'latest' },
  },
  // After the versions that use them, because a file that nothing uses is deleted.
  {
    name: 'look_file',
    key: ['id'],
    text: ['id', 'data'],
    number: ['created_at'],
    rows: 5,
  },
  {
    name: 'site_text',
    key: ['id'],
    text: ['id', 'site'],
    number: ['published', 'latest', 'was_published', 'decided'],
    parent: { table: 'site', column: 'site' },
    restored: ({ published = null, was_published: before = null, ...row }) => ({
      ...row,
      published: null,
      was_published: published ?? before,
    }),
  },
  {
    name: 'revision',
    key: ['text_id', 'number'],
    text: ['text_id', 'title', 'body', 'url', 'author'],
    number: ['number', 'starts_at', 'ends_at', 'is_exact', 'created_at'],
    parent: { table: 'site_text', column: 'text_id', knows: 'latest' },
  },
  // Its pages are read again.
  {
    name: 'website',
    key: ['site'],
    text: ['site', 'address', 'leave_out', 'rhythm'],
    number: ['saved'],
    parent: { table: 'site', column: 'site' },
  },
  {
    name: 'spending',
    key: ['site', 'day'],
    text: ['site', 'day'],
    number: ['nano_usd'],
    parent: { table: 'site', column: 'site' },
  },
  {
    name: 'model_use',
    key: ['site', 'day', 'model'],
    text: ['site', 'day', 'model'],
    number: ['calls', 'fresh', 'cache_read', 'cache_write', 'out', 'nano_usd'],
    parent: { table: 'site', column: 'site' },
  },
  {
    name: 'activity',
    key: ['site', 'day', 'kind'],
    text: ['site', 'day', 'kind'],
    number: ['count'],
    parent: { table: 'site', column: 'site' },
  },
  {
    name: 'person',
    key: ['id'],
    text: ['id', 'email', 'name', 'role'],
    number: ['admitted', 'access', 'wants_alerts'],
    restored: (row) => ({ ...row, admitted: 0, access: Number(row['access']) + 1, restored: 1 }),
    isShared: true,
  },
  {
    name: 'audit',
    key: ['id'],
    text: ['id', 'person_id', 'person_name', 'action', 'target_id', 'target_name', 'detail'],
    number: ['at'],
    restored: (row) => ({ ...row, restored: 1 }),
    isShared: true,
  },
  {
    name: 'conversation',
    key: ['id'],
    text: ['id', 'site', 'locale'],
    number: ['started_at', 'expires_at'],
    parent: { table: 'site', column: 'site' },
    isWanted: ({ id, expires_at: expiresAt }, { deleted, now }) =>
      !deleted.chats.has(String(id)) && Number(expiresAt) > now,
    // Not the hash of any token, so that nobody can go on with it.
    restored: (row) => ({ ...row, token_hash: `restored ${row['id']}` }),
  },
  {
    name: 'turn',
    key: ['conversation', 'id'],
    text: [
      'conversation',
      'id',
      'site',
      'attempt',
      'question',
      'answer',
      'outcome',
      'reason',
      'sources',
      'behind',
      'record',
      'search',
    ],
    number: ['helpful', 'started_at'],
    parent: { table: 'conversation', column: 'conversation' },
    // Nobody answers it any more.
    isWanted: ({ outcome }) => outcome !== null,
  },
];
