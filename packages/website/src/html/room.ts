/** A page would take more than there is. */
export class TooLargeError extends Error {
  override name = 'TooLargeError';
}

/**
 * How much of something one page may bring. A small page can say everything again and again, so what counts is what comes
 * of it.
 */
export class Room {
  #left: number;

  constructor(most: number) {
    this.#left = most;
  }

  take(count: number): void {
    this.#left -= count;
    if (this.#left < 0) {
      throw new TooLargeError();
    }
  }
}
