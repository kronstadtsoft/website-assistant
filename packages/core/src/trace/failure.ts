// What a trace may say about an error. Never its text: that can hold a visitor's question.

/** One line of a trace takes only these. */
export const SAFE_WORDS = /^[\w .:/-]{1,80}$/u;
const NOT_SAFE = /[^\w .:/-]/gu;
const LONGEST = 80;
/** A line of a stack that names a function, such as `at async Object.read (index.js:1:2)`. */
const CALL =
  /^\s+at (?:async )?(?:new )?(?:[\w$]+\.)*#?(?<name>[\w$]+) \((?!node:|cloudflare-internal:)/u;
const MAX_CALLS = 4;

export interface Failure {
  /** The name of the error. */
  reason: string;
  /** In which functions it happened, the innermost first. Without it, an error of the platform could come from anywhere. */
  place?: string;
}

export function failureOf(error: unknown): Failure {
  const reason = errorName(error);
  const place = error instanceof Error ? placeOf(error) : '';
  return place === '' ? { reason } : { reason, place };
}

/** What a line of a trace takes of this text. */
export function safeWords(text: string): string {
  return text.replaceAll(NOT_SAFE, '').slice(0, LONGEST);
}

export function errorName(error: unknown): string {
  const name = error instanceof Error ? error.name : 'unknown error';
  return SAFE_WORDS.test(name) ? name : 'error';
}

function placeOf({ stack = '', message }: Error): string {
  // The text of the error comes first in the stack, and it could look like a line of it.
  const start = stack.indexOf(message);
  if (start === -1) {
    return '';
  }
  const names = stack
    .slice(start + message.length)
    .split('\n')
    .map((line) => CALL.exec(line)?.groups?.['name'])
    .filter((name) => name !== undefined);
  return safeWords(names.slice(0, MAX_CALLS).join('/'));
}
