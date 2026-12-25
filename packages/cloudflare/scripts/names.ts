// What the parts of an installation are called in a Cloudflare account. It can have several of them, and other things.
import { createHash } from 'node:crypto';

/** The one that nobody gave a name. All that is ours begins with this. */
export const DEFAULT_NAME = 'website-assistant';

/** The database, and the beginning of the names of the Workers and the buckets. */
export function resourceName(installation: string): string {
  return installation === DEFAULT_NAME ? DEFAULT_NAME : `${DEFAULT_NAME}-${installation}`;
}

/** What the commands need to know which one is meant. */
export function optionFor(installation: string): string {
  return installation === DEFAULT_NAME ? '' : ` --installation ${installation}`;
}

/** A name in the settings that `pnpm dev` uses too, as it is for this installation. */
export function nameFor(installation: string, name: string): string {
  return name.replace(DEFAULT_NAME, resourceName(installation));
}

/** Workers of one account that have the same ID would count together. */
export function limitIdFor(installation: string, id: string): string {
  const digest = createHash('sha256').update(`${installation} ${id}`).digest();
  return installation === DEFAULT_NAME ? id : String(digest.readUInt32BE());
}
