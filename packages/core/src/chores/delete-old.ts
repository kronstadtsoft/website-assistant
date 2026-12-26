import type { Deletions } from '../backup/deletions.ts';
import type { Database } from '../database.ts';
import { allDone } from '../shared/all-done.ts';
import { type Clock, DAY } from '../shared/time.ts';
import { KEEP_ALERTS_DAYS, KEEP_AUDIT_DAYS, KEEP_TRACES_DAYS } from '../shared/values.ts';
import { clearSites } from '../site/clear-sites.ts';

/** Deletes what is older than we may keep it, and what nobody needs any more, also when one of the parts fails. Returns how much that was. */
export async function deleteOld({
  database: { sites, chats, signIn, audit, traces, alerts, vectors, websites, lookFiles },
  deletions,
  clock,
}: {
  database: Pick<
    Database,
    | 'sites'
    | 'chats'
    | 'signIn'
    | 'audit'
    | 'traces'
    | 'alerts'
    | 'vectors'
    | 'websites'
    | 'lookFiles'
  >;
  deletions: Deletions;
  clock: Clock;
}): Promise<number> {
  const now = clock.now();
  const counts = await allDone([
    clearSites({ sites, deletions }),
    chats.expire(now),
    signIn.expire(now),
    audit.expire(now - KEEP_AUDIT_DAYS * DAY),
    traces.expire(now - KEEP_TRACES_DAYS * DAY),
    alerts.expire(now - KEEP_ALERTS_DAYS * DAY),
    websites.expire(now),
    vectors.forget(now),
    // Whoever tries a picture saves the look in the meantime, or not at all.
    lookFiles.expire(now - DAY),
    deletions.expire(now),
  ]);
  return counts.reduce((sum, count) => sum + count, 0);
}
