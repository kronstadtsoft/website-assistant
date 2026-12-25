// The money of a run. It also lasts over the commands that go on with the run.
import { createPurse, type Purse } from '@website-assistant/core';

export interface Budget extends Purse {
  /** With what is still held for the answers that are being written. */
  spent: () => number;
}

export function createBudget(most: number, before: number): Budget {
  const purse = createPurse(most - before);
  let spent = before;
  return {
    take(nanoUsd) {
      const isTaken = purse.take(nanoUsd);
      spent += isTaken ? nanoUsd : 0;
      return isTaken;
    },
    back(nanoUsd) {
      purse.back(nanoUsd);
      spent -= nanoUsd;
    },
    spent: () => spent,
  };
}
