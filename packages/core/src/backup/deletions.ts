// What was deleted. A backup that was taken before still holds it, and a restore must leave it out.
import type { BlobStore } from '../shared/blobs.ts';
import { DAY, dayOf } from '../shared/time.ts';
import { MAX_SETTINGS } from '../shared/values.ts';

const CHATS = 'deleted/';
const SITES = 'deleted-sites/';

export interface Deleted {
  chats: ReadonlySet<string>;
  sites: ReadonlySet<string>;
}

/** One empty file for each, apart from the database, because a restore begins when the database is lost. */
export interface Deletions {
  /**
   * Before the chat is deleted. So a restore never brings back one that somebody was told is gone.
   * A chat that reached its own date is not here: a backup knows that date, and it never moves to an earlier day.
   */
  noteChat: (conversation: string, now: number) => Promise<void>;
  /** After the site is deleted, because one that is still there must never be missing after a restore. */
  noteSite: (site: string) => Promise<void>;
  /** Whether there was a site with this name. No other one gets it, because a restore could not tell the two apart. */
  hadSite: (site: string) => Promise<boolean>;
  all: () => Promise<Deleted>;
  /** Forgets the chats that no copy can hold any more. Returns how many. */
  expire: (now: number) => Promise<number>;
}

export function createDeletions(files: BlobStore): Deletions {
  return {
    noteChat: async (conversation, now) =>
      files.write(`${CHATS}${dayOf(now)}/${conversation}`, new Uint8Array()),
    noteSite: async (site) => files.write(`${SITES}${site}`, new Uint8Array()),
    hadSite: async (site) => (await files.read(`${SITES}${site}`)) !== null,
    async all() {
      const [chats, sites] = await Promise.all([files.list(CHATS), files.list(SITES)]);
      return { chats: namesOf(chats), sites: namesOf(sites) };
    },
    async expire(now) {
      const before = `${CHATS}${dayOf(now - (MAX_SETTINGS.retentionDays + 1) * DAY)}`;
      const names = await files.list(CHATS, { before });
      await files.remove(names);
      return names.length;
    },
  };
}

function namesOf(files: string[]): Set<string> {
  return new Set(files.map((file) => file.slice(file.lastIndexOf('/') + 1)));
}
