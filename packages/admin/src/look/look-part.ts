import type { Look } from '@website-assistant/core';

/** What every part of the page gets: the whole look, and a way to change some of it. */
export interface LookPartProps {
  look: Look;
  onChange: (change: Partial<Look>) => void;
}

/** The options of a field, from the words that it has for each of them. */
export function optionsOf<T extends string>(
  names: Record<T, string>,
): { value: T; name: string }[] {
  const values: readonly T[] = Object.keys(names).filter((value): value is T => value in names);
  return values.map((value) => ({ value, name: names[value] }));
}
