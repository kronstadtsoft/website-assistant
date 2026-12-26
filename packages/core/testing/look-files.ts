// Files that look like a picture and a font from the outside, which is all that the product looks at.
import type { Bytes } from '../src/shared/seal.ts';

const HEADER = 48;

/** A PNG of this size. `more` makes it another one. */
export function samplePicture({ side = 64, more = 'a' } = {}): Bytes {
  const start = Uint8Array.fromHex('89504e470d0a1a0a0000000d49484452');
  const picture = new Uint8Array(40 + more.length);
  picture.set(start);
  const view = new DataView(picture.buffer);
  view.setUint32(16, side);
  view.setUint32(20, 1);
  picture.set(new TextEncoder().encode(more), 40);
  return picture;
}

/**
 * A WOFF2 font with these tables. Each table is the bytes that describe it: its name and how it is packed, then its
 * lengths.
 */
export function sampleFont(tables: number[][] = [[0, 5]]): Bytes {
  const list = tables.flat();
  const font = new Uint8Array(HEADER + list.length + 4);
  font.set(new TextEncoder().encode('wOF2'));
  new DataView(font.buffer).setUint16(12, tables.length);
  font.set(list, HEADER);
  return font;
}

/** The name of the table that a font has when one file has every weight. */
export const FVAR = 47;
