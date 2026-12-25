// Enter sends the question, but not the Enter that ends a composed word, as in Japanese or Korean.

type Key = Pick<KeyboardEvent, 'key' | 'shiftKey' | 'isComposing' | 'timeStamp'>;

export interface SendKey {
  /** A composed word has ended. */
  endWord: (event: Pick<Event, 'timeStamp'>) => void;
  /** Must hear of every key that is pressed. */
  isPressed: (event: Key) => boolean;
}

/** Nobody presses Enter twice in this time. */
const SAME_KEY_MS = 100;

export function createSendKey(): SendKey {
  // Most browsers report this Enter while the word is still open. Safari reports it only after the end of the word, as if
  // it had nothing to do with it.
  let isReported = false;
  let endedAt = Number.NEGATIVE_INFINITY;

  return {
    endWord({ timeStamp }) {
      endedAt = isReported ? Number.NEGATIVE_INFINITY : timeStamp;
      isReported = false;
    },
    isPressed({ key, shiftKey, isComposing, timeStamp }) {
      if (key !== 'Enter') {
        // So the next Enter is not the one that ended the word.
        endedAt = Number.NEGATIVE_INFINITY;
        return false;
      }
      if (shiftKey) {
        return false;
      }
      isReported = isComposing;
      return !isComposing && timeStamp - endedAt >= SAME_KEY_MS;
    },
  };
}
