import { fold } from './fold.ts';

/** So many first letters say which word it is, so that "livrare" and "livrăm" are the same. */
const STEM = 5;

/** The beginnings of the longer words of a text. What works without intelligence compares texts by them. */
export function wordStarts(text: string): string[] {
  return Array.from(fold(text).matchAll(/[\p{L}\p{N}]{4,}/gu), ([word]) => word.slice(0, STEM));
}
