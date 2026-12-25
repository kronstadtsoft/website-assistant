// Checks for data from outside: what the browser kept, and what the server answers.
export type Check<T> = (value: unknown) => value is T;
type Checks = Record<string, Check<unknown>>;
type Checked<T extends Checks> = {
  [Key in keyof T]: T[Key] extends Check<infer Value> ? Value : never;
};

/** Undefined when the text is not JSON. */
export function parsed(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

export function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

export function isText(value: unknown): value is string {
  return typeof value === 'string';
}

export function oneOf<T>(values: readonly T[]): Check<T> {
  const known = new Set<unknown>(values);
  return (value): value is T => known.has(value);
}

export function orNull<T>(check: Check<T>): Check<T | null> {
  return (value): value is T | null => value === null || check(value);
}

export function listOf<T>(check: Check<T>): Check<T[]> {
  return (value): value is T[] => Array.isArray(value) && value.every((item) => check(item));
}

/** An object with at least these fields. */
export function shape<T extends Checks>(checks: T): Check<Checked<T>> {
  return (value): value is Checked<T> =>
    isObject(value) &&
    Object.entries(checks).every(([key, check]) => check(Reflect.get(value, key)));
}
