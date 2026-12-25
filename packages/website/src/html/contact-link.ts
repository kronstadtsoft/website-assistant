// Phone numbers and e-mail addresses that stand only behind a link.
import { personalIn } from '@website-assistant/core/contacts';
import { attribute, type Element, hrefOf } from './elements.ts';

const EMAIL = /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/u;
const PHONE = /^(?=(?:\D*\d){3})[\d\s().+/*#\p{Pd}\u2212]+$/u;
const CONTACT = /^(?:tel|mailto):(?<found>[^?]+)/iu;
const PROTECTED = /\/cdn-cgi\/l\/email-protection#(?<found>[\da-f]+)$/iu;
const HEX = 16;
const BYTE = /[\da-f]{2}/giu;

/** Whether it dials or writes, so that it leads to no page. */
export function isContactLink(link: Element): boolean {
  return /^(?:tel|mailto):|^[^?#]*\/cdn-cgi\/l\/email-protection(?:#|$)/iu.test(hrefOf(link));
}

/** What the link dials or writes to. Undefined for a link to a page, and for anything else than an address. */
export function contactIn(link: Element): string | undefined {
  if (link.tagName !== 'a') {
    return undefined;
  }
  const href = hrefOf(link);
  const contact = decoded(foundBy(CONTACT, href));
  return EMAIL.test(contact) || PHONE.test(contact) ? contact : emailFrom(foundBy(PROTECTED, href));
}

function foundBy(pattern: RegExp, text: string): string {
  return pattern.exec(text)?.groups?.['found'] ?? '';
}

/** The last digits are the same with and without the number of the country. */
const SAME = 9;

/** The same for every way to write it. */
export function plainContact(contact: string): string {
  return contact.includes('@') ? contact.toLowerCase() : digitsOf(contact).slice(-SAME);
}

/** Whether the words of a link show a contact of this kind. What visitors see counts, also when it is another one. */
export function showsContact(words: string, contact: string): boolean {
  return contact.includes('@')
    ? words.includes('@')
    : personalIn(words).some(({ kind }) => kind === 'phone');
}

/** Also when the page has it in several parts. */
const DIGITS = /\d(?:[\s()./|\p{Pd}\u2212]{0,3}\d)*/gu;
/** A shorter number, such as 112, can be a part of any other. */
const LONG = 6;

/** Whether a text has this contact, however its number is written. */
export function isNamedIn(text: string, contact: string): boolean {
  const wanted = plainContact(contact);
  if (contact.includes('@')) {
    return text.toLowerCase().includes(wanted);
  }
  return (text.match(DIGITS) ?? [])
    .map((number) => digitsOf(number))
    .some((number) => number === wanted || (wanted.length >= LONG && number.includes(wanted)));
}

function digitsOf(text: string): string {
  return text.replaceAll(/\D/gu, '');
}

/** An e-mail address in place of its words, which Cloudflare writes as numbers. A browser shows it, so visitors read it. */
export function protectedEmail(element: Element): string | undefined {
  return emailFrom(attribute(element, 'data-cfemail') ?? '');
}

function emailFrom(code: string): string | undefined {
  if (code === '') {
    return undefined;
  }
  const [key = 0, ...bytes] = (code.match(BYTE) ?? []).map((byte) => Number.parseInt(byte, HEX));
  const email = new TextDecoder().decode(Uint8Array.from(bytes, (byte) => exclusiveOr(byte, key)));
  return EMAIL.test(email) ? email : undefined;
}

/** The first number hides all the others: in each place where it has a 1, they are turned round. */
function exclusiveOr(one: number, other: number): number {
  let result = 0;
  for (let place = 1; place <= Math.max(one, other); place += place) {
    const isSet = Math.floor(one / place) % 2 !== Math.floor(other / place) % 2;
    result += isSet ? place : 0;
  }
  return result;
}

function decoded(address: string): string {
  try {
    return decodeURIComponent(address).trim();
  } catch {
    return '';
  }
}
