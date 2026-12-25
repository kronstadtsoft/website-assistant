import { MINUTE } from './time.ts';

const LEASE_MINUTES = 5;
/**
 * What one run of the timer takes, no other run gets for so long. It is more than any run needs, so when it is over the
 * run was interrupted.
 */
export const LEASE = LEASE_MINUTES * MINUTE;
