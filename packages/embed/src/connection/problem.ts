import { CHAT_REFUSALS } from '@website-assistant/core/values';

/** Why there is no answer: the server refused, the network failed, or the visitor cancelled. */
export const PROBLEMS = [...CHAT_REFUSALS, 'offline', 'cancelled'] as const;
export type Problem = (typeof PROBLEMS)[number];

export class ConnectionError extends Error {
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem);
    this.name = 'ConnectionError';
    this.problem = problem;
  }
}

export function problemOf(error: unknown): Problem {
  return error instanceof ConnectionError ? error.problem : 'unavailable';
}
