import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;

// One clock for the whole page, however many lines of a table look at it.
const waiting = new Set<() => void>();
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function tick(): void {
  now = Date.now();
  for (const tell of waiting) {
    tell();
  }
}

function subscribe(tell: () => void): () => void {
  if (waiting.size === 0) {
    now = Date.now();
    timer = setInterval(tick, MINUTE);
  }
  waiting.add(tell);
  return () => {
    waiting.delete(tell);
    if (waiting.size === 0) {
      clearInterval(timer);
    }
  };
}

/** The time, so that what is scheduled becomes live on the screen too. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, () => now);
}
