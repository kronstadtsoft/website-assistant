// The same number can be written with the signs of many alphabets, and with many kinds of spaces and dashes.
import { must } from '../shared/must.ts';

/** Digits and letters in a circle, and small digits below the line. */
const DRESSED = String.raw`\u2460-\u2468\u24EA\u24B6-\u24E9\u2080-\u2089`;
/** The same above the line. Behind a digit they lead to a note: 0722 123 456¹. */
const RAISED = String.raw`(?<!\d)[\u00B2\u00B3\u00B9\u2070\u2074-\u2079]`;
const UNUSUAL = new RegExp(
  String.raw`(?=[\u{80}-\u{FFFF}])(?:[\p{Nd}\p{Pd}\p{Zs}\u2212\u3002\uFE52\uFE62\uFE6B\uFF01-\uFF5E\uFF61${DRESSED}]|${RAISED})`,
  'gu',
);
const DIGIT = /\p{Nd}/u;
const DASH = /[\p{Pd}\u2212]/u;
const SPACE = /\p{Zs}/u;
/** A browser takes them for the dot in the name of a website. */
const DOT = /[\u3002\uFF61]/u;
const DIGITS = 10;

/** With 0 to 9, one space, one dash and one dot. Every letter keeps its place. */
export function withPlainSigns(text: string): string {
  return text.replaceAll(UNUSUAL, plainOf);
}

function plainOf(sign: string): string {
  if (DIGIT.test(sign)) {
    return String(valueOf(sign));
  }
  if (SPACE.test(sign)) {
    return ' ';
  }
  if (DOT.test(sign)) {
    return '.';
  }
  return DASH.test(sign) ? '-' : sign.normalize('NFKC');
}

/** In every alphabet the digits stand in a row that begins with the zero. */
function valueOf(digit: string): number {
  const code = must(digit.codePointAt(0));
  let before = 0;
  while (DIGIT.test(String.fromCodePoint(code - before - 1))) {
    before += 1;
  }
  return before % DIGITS;
}
