// The list of tables at the start of a WOFF2 font (https://www.w3.org/TR/WOFF2). Only what tells whether one file has
// every weight.
import type { Bytes } from '../shared/seal.ts';

const NUMBER_OF_TABLES = 12;
const FIRST_TABLE = 48;
/** The first byte of a table: its name as a number, and twice this for each version of how it was packed. */
const NAMES = 64;
/** For a name that has no number. Then its four letters follow. */
const OTHER_NAME = 63;
const LETTERS = 4;
/** The table of a font that can have any weight. */
const FVAR = 47;
/** The tables of the shapes. They are packed in version 0, and all others in every other version. */
const GLYF = 10;
const LOCA = 11;
const SHAPES_AS_THEY_ARE = 3;
/** A length has seven bits in each byte, and the last byte is below this. */
const GOES_ON = 128;

export function isVariable(font: Bytes): boolean {
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const amount = font.length < FIRST_TABLE ? 0 : view.getUint16(NUMBER_OF_TABLES);
  let at = FIRST_TABLE;
  for (let table = 0; table < amount && at < font.length; table += 1) {
    const first = view.getUint8(at);
    const name = first % NAMES;
    if (name === FVAR) {
      return true;
    }
    at = afterLength(font, at + 1 + (name === OTHER_NAME ? LETTERS : 0));
    if (isPacked(name, Math.floor(first / NAMES))) {
      at = afterLength(font, at);
    }
  }
  return false;
}

function isPacked(name: number, version: number): boolean {
  return name === GLYF || name === LOCA ? version !== SHAPES_AS_THEY_ARE : version !== 0;
}

function afterLength(font: Bytes, start: number): number {
  let at = start;
  while ((font[at] ?? 0) >= GOES_ON) {
    at += 1;
  }
  return at + 1;
}
