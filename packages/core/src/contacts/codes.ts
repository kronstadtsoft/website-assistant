import type { Contact } from './contact.ts';

/** A kind of code that people write in groups or without them, such as "4111 1111 1111 1111". */
export interface CodeForm<Kind> {
  /** What is written together. */
  group: RegExp;
  /** How the first group of a code looks. Most words look different, and then nothing more is worked out. */
  first: RegExp;
  /** No code is shorter or longer, without what stands between its groups. */
  min: number;
  max: number;
  /** Null when these groups are not a code. Codes have a check digit, so this can be known. */
  kindOf: (groups: string[]) => Kind | null;
}

const BETWEEN = /^\s{0,2}[-./_,|]?\s{0,2}$/u;

/** Of each one the longest row of groups that is a code, whatever comes after it. The value is without what stands between. */
export function codesIn<Kind>(text: string, form: CodeForm<Kind>): Contact<Kind>[] {
  const groups = [...text.matchAll(form.group)];
  const codes: Contact<Kind>[] = [];
  let from = 0;
  for (const [index, { 0: group, index: start }] of groups.entries()) {
    const mayBegin = start >= from && form.first.test(group);
    // Each of them has a letter at least.
    const code = mayBegin
      ? longestCode(text, start, groups.slice(index, index + form.max), form)
      : null;
    if (code) {
      codes.push(code);
      from = code.end;
    }
  }
  return codes;
}

/** Begins with the first of these groups. */
function longestCode<Kind>(
  text: string,
  start: number,
  groups: RegExpExecArray[],
  { min, max, kindOf }: CodeForm<Kind>,
): Contact<Kind> | null {
  let longest: Contact<Kind> | null = null;
  const written: string[] = [];
  let length = 0;
  let end = start;
  for (const { 0: group, index: next } of groups) {
    if (!BETWEEN.test(text.slice(end, next)) || length + group.length > max) {
      break;
    }
    written.push(group);
    length += group.length;
    end = next + group.length;
    const kind = length < min ? null : kindOf(written);
    longest = kind === null ? longest : { kind, value: written.join(''), start, end };
  }
  return longest;
}
