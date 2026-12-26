/** Fails when the time is over, because it is not written anywhere that a binding of Cloudflare stops then. */
export async function inTime<T>(
  within: number,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const tooSlow = new Error('too slow');
  if (within <= 0) {
    throw tooSlow;
  }
  const control = new AbortController();
  const { promise: givenUp, reject } = Promise.withResolvers<never>();
  const timer = setTimeout(() => {
    control.abort(tooSlow);
    reject(tooSlow);
  }, within);
  try {
    return await Promise.race([work(control.signal), givenUp]);
  } finally {
    clearTimeout(timer);
  }
}
