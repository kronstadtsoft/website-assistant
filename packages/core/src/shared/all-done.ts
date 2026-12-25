/** Waits for all of them, so that one that fails does not leave the others half done. Then the first failure counts. */
export async function allDone<Result>(work: Promise<Result>[]): Promise<Result[]> {
  await Promise.allSettled(work);
  return Promise.all(work);
}
