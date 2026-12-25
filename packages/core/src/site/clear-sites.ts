import type { Deletions } from '../backup/deletions.ts';
import type { SiteStore } from './site-store.ts';

/** In one go. A timer does the rest. */
const MOST_STEPS = 10;

/**
 * Deletes what is left of the sites that were deleted: a site can have more conversations than a database deletes
 * at once. Returns how many sites those were.
 */
export async function clearSites({
  sites,
  deletions,
}: {
  sites: Pick<SiteStore, 'deleted' | 'clear'>;
  deletions: Pick<Deletions, 'noteSite'>;
}): Promise<number> {
  const all = await sites.deleted();
  for (const id of all) {
    // First, because nothing else remembers the site when it is cleared.
    await deletions.noteSite(id);
    let isClear = false;
    for (let step = 0; step < MOST_STEPS && !isClear; step += 1) {
      isClear = await sites.clear(id);
    }
  }
  return all.length;
}
