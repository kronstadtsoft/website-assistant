// Finds the contacts in a text.
import { accountsIn, cardsAndPeopleIn } from './accounts.ts';
import type { Contact, Personal } from './contact.ts';
import { destinationOf, namedLinksIn, openedLinksIn } from './links.ts';
import { phoneReadingsIn, phonesIn } from './phones.ts';
import { eachOnce, without } from './pieces.ts';
import { withPlainSigns } from './plain-signs.ts';

type Finder<Kind> = (text: string) => Contact<Kind>[];

/** What comes first is not looked for in the others: there can be a mailbox in a link, and a phone number in a mailbox. */
const NUMBERS: Finder<Personal>[] = [accountsIn, cardsAndPeopleIn];
const PERSONAL: Finder<Personal>[] = [emailsIn, ...NUMBERS, phonesIn];
const BEFORE_PHONES: Finder<Contact['kind']>[] = [
  openedLinksIn,
  emailsIn,
  namedLinksIn,
  ...NUMBERS,
];

/** In the order of the text. */
export function contactsIn(text: string): Contact[] {
  return foundBy([...BEFORE_PHONES, phonesIn], text);
}

/** The same, for whoever knows some of the phone numbers. Of all ways to read one, the known one counts. */
export function contactsWith(isKnown: (phone: Contact) => boolean, text: string): Contact[] {
  const known: Finder<'phone'> = (left) =>
    eachOnce(phoneReadingsIn(left).filter((phone) => isKnown(phone)));
  return foundBy([...BEFORE_PHONES, known, phonesIn], text);
}

/** Without the links, but also what stands in one. */
export function personalIn(text: string): Contact<Personal>[] {
  return foundBy(PERSONAL, text);
}

/** What else the text says. */
export function besidePersonal(text: string): string {
  return without(text, personalIn(text));
}

function foundBy<Kind>(finders: Finder<Kind>[], text: string): Contact<Kind>[] {
  const all: Contact<Kind>[] = [];
  let left = withPlainSigns(text);
  for (const find of finders) {
    const found = find(left);
    all.push(...found);
    left = found.length === 0 ? left : without(left, found);
  }
  return all.toSorted((one, other) => one.start - other.start);
}

/** All of its name, so that nobody has the mailbox of a colleague as the end of their own. What a link needs is no part. */
const EMAIL =
  /(?<![\p{L}\p{N}!$%'*+^_`{|}~.-])(?<name>[\p{L}\p{N}!$%'*+^_`{|}~.-]+)@(?<host>[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+)/gu;
/** These stand around a mailbox much more often than in it, as in **a@b.ro**. */
const AROUND_EMAIL = /^['*`|]+/u;

function emailsIn(text: string): Contact<'email'>[] {
  return [...text.matchAll(EMAIL)].flatMap((match) => {
    const { name: written = '', host = '' } = match.groups ?? {};
    const name = written.replace(AROUND_EMAIL, '');
    const end = match.index + match[0].length;
    const start = match.index + written.length - name.length;
    const value = `${name.toLowerCase()}@${destinationOf(host)}`;
    return name === '' ? [] : [{ kind: 'email', value, start, end }];
  });
}
