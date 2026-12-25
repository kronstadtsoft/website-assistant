/** For a value that cannot be missing here. If it is, the error says so at this place, not somewhere later. */
export function must<T>(value: T | null | undefined, what = 'a value'): T {
  if (value === null || value === undefined) {
    throw new Error(`${what} is missing`);
  }
  return value;
}
