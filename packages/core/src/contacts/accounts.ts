// The numbers of accounts, of cards and of people. All of them have a check digit.
import { type CodeForm, codesIn } from './codes.ts';
import type { Contact } from './contact.ts';

const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{11,}$/iu;
const IBAN_START = 4;
/** A long row of words has the right check digits now and then, but it has small letters and few digits. */
const IBAN_DIGITS = 10;
const IBAN_DIVISOR = 97;
const LETTERS = 36;

/** With spaces only where a card has them. Sizes and hours in a row can have the right check digit too. */
const CARD = /^(?=[3-6]|2[2-7])(?:(?:\d{4} ?){3}\d{1,4}(?: ?\d{1,4})?|\d{4} ?\d{6} ?\d{4,5})$/u;
const NINE = 9;

const CNP = /^[1-9]\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{6}$/u;
const CNP_WEIGHTS = Array.from('279146358279', Number);
const CNP_DIVISOR = 11;
const TEN = 10;

const ACCOUNTS: CodeForm<'iban'> = {
  group: /(?<![\p{L}\p{N}])[a-z0-9]+(?![\p{L}\p{N}])/giu,
  first: /^[a-z]{2}(?:\d{2}|\d?$)/iu,
  min: 15,
  max: 34,
  kindOf: (groups) => (isIban(groups.join('')) ? 'iban' : null),
};
const NUMBERS: CodeForm<'card' | 'cnp'> = {
  // Behind a + or 00 stands the country of a phone number.
  group: /(?<![+\d])(?<!(?<!\d)00[ .-]?)\d+/gu,
  first: /^[1-9]/u,
  min: 13,
  max: 19,
  kindOf(groups) {
    if (isPersonalNumber(groups.join(''))) {
      return 'cnp';
    }
    return isCardNumber(groups) ? 'card' : null;
  },
};

export function accountsIn(text: string): Contact<'iban'>[] {
  return codesIn(text, ACCOUNTS).map((code) => ({ ...code, value: code.value.toLowerCase() }));
}

export function cardsAndPeopleIn(text: string): Contact<'card' | 'cnp'>[] {
  return codesIn(text, NUMBERS);
}

/** ISO 13616: with its first four characters at the end, and letters as numbers from 10, the rest is 1. */
function isIban(code: string): boolean {
  // Most words end here, so the rest is not worked out for them.
  if (!IBAN.test(code)) {
    return false;
  }
  const isWritten =
    code === code.toUpperCase() || code.replaceAll(/\D/gu, '').length >= IBAN_DIGITS;
  if (!isWritten) {
    return false;
  }
  const digits = Array.from(code.slice(IBAN_START) + code.slice(0, IBAN_START), (character) =>
    String(Number.parseInt(character, LETTERS)),
  ).join('');
  let rest = 0;
  for (const digit of digits) {
    rest = (rest * TEN + Number(digit)) % IBAN_DIVISOR;
  }
  return rest === 1;
}

/** By the check digit that all card numbers have (Luhn). */
function isCardNumber(groups: string[]): boolean {
  if (!CARD.test(groups.join(' '))) {
    return false;
  }
  let sum = 0;
  for (const [index, digit] of Array.from(groups.join(''), Number).toReversed().entries()) {
    const doubled = digit * 2;
    const everySecond = doubled > NINE ? doubled - NINE : doubled;
    sum += index % 2 === 1 ? everySecond : digit;
  }
  return sum % TEN === 0;
}

/** The Romanian personal number (CNP) holds a date, and its last digit is a check digit. */
function isPersonalNumber(code: string): boolean {
  if (!CNP.test(code)) {
    return false;
  }
  let sum = 0;
  for (const [index, weight] of CNP_WEIGHTS.entries()) {
    sum += weight * Number(code[index]);
  }
  const rest = sum % CNP_DIVISOR;
  return Number(code.at(-1)) === (rest === TEN ? 1 : rest);
}
