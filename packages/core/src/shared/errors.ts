/** Why a change was not made. The panel has words for each of them. */
export const REFUSED = [
  /** The person may not do this, or their access has changed since they signed in. */
  'not allowed',
  'not found',
  /** Somebody else has changed the same thing meanwhile. */
  'changed',
  /** The name or the place is taken: an address that somebody has, an installation that is not empty. */
  'taken',
  /** A backup is being restored. Until that has ended, nothing can be changed. */
  'restoring',
] as const;
export type Refused = (typeof REFUSED)[number];

export class RefusedError extends Error {
  override name = 'RefusedError';
  readonly reason: Refused;

  constructor(reason: Refused) {
    super(reason);
    this.reason = reason;
  }
}

/** What a store gave back, or a refusal when it is not there. */
export function found<T>(one: T | null): T {
  if (one === null) {
    throw new RefusedError('not found');
  }
  return one;
}
