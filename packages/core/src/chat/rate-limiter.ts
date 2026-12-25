/** Each kind of limit has its own number of calls for each minute. */
export type LimitKind = 'opening' | 'conversation' | 'network';

export interface RateLimiter {
  allow: (kind: LimitKind, key: string) => Promise<boolean>;
}
