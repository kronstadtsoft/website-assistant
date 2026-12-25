// What people type for addresses and lists, and what they mean by it.
import { originOf } from '@website-assistant/core/values';

/** One thing on each line. */
export function linesOf(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

const HAS_SCHEME = /^[a-z]+:\/\//iu;
/** People write `www.example.com`, or copy the whole address of a page. */
export function withScheme(address: string): string {
  const text = address.trim();
  return HAS_SCHEME.test(text) ? text : `https://${text}`;
}

/** The site that an address is on. Null when it is no address, or one that is not safe. */
export function originIn(address: string): string | null {
  return originOf(withScheme(address));
}
