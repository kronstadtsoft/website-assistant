import { z } from 'zod';
import type { Act } from '../audit/audit.ts';
import type { Deleted } from './deletions.ts';
import type { Job } from './job-store.ts';

/** Some rows of one table, as they are stored. What was not in the backup has the value that a new row would have. */
export const Piece = z.strictObject({
  table: z.string(),
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))),
});
export type Piece = z.infer<typeof Piece>;

/** A day of which nobody knows what was spent. All that the caps still leave of it counts as spent. */
export interface LostDay {
  site: string;
  day: string;
  /** In billionths of a dollar. */
  caps: { day: number; month: number };
}

/** What a backup reads and a restore writes: everything except what lets somebody in, and what is technical. */
export interface BackupStore {
  /** The number of the newest migration. A backup can be read by this version or a newer one. */
  format: number;
  /** Asks for a backup, on behalf of a person or by the timer. Refused as 'taken' while another one is at work. */
  begin: (by: Act | null, job: Omit<Job, 'name'>) => Promise<void>;
  /** The rows after a place, in an order in which they can be loaded again. The first ones without a place. */
  read: (after: string | null) => Promise<{ piece: Piece; next: string | null }>;

  /** Refused as 'taken' unless there is no site and no chat yet, and nothing left of a site that was deleted. Nobody can change anything until the restore has ended. */
  beginRestore: (act: Act, job: Omit<Job, 'name'>) => Promise<void>;
  /**
   * Loads a piece and saves the state of the job, for the run that has it. Loading a piece twice does no harm.
   * No site and no text is public afterwards, and nobody can sign in: each remembers what it was, and a person decides.
   * Sites and chats that were `deleted`, and chats past their date, are left out, and so are questions that had no answer yet.
   */
  load: (
    run: string,
    loaded: { piece: Piece; state: string },
    but: { deleted: Deleted; now: number },
  ) => Promise<void>;
  /** The last step of the run that has the job. What is left of a month goes to the first of its lost days. */
  endRestore: (run: string, lost: LostDay[]) => Promise<void>;
  /** Stops this restore and removes everything that it loaded, and nothing else. */
  giveUp: (act: Act, job: string) => Promise<void>;
}
