// Whether two contacts are the same one, although they are written differently.
import type { Contact } from './contact.ts';

/** Whether what somebody said is this known contact. Not the other way round: they can say less than what is known. */
export function isSame(known: Contact, { kind, value }: Contact): boolean {
  if (kind !== known.kind) {
    return false;
  }
  return (
    known.value === value ||
    (kind === 'phone' && isSamePhone(known.value, value)) ||
    (kind === 'link' && isWithoutEnd(known.value, value))
  );
}

/** So many digits have the shortest ones, without their area. */
const SHORTEST_PHONE = 7;

/** Countries, as they are dialled (E.164): of one digit, of two, or of three. */
const COUNTRY = String.raw`\+(?:[17]|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|(?:2[1-689]|3[578]|42|5[09]|6[7-9]|8[05789]|9[679])\d)`;
const ONLY_COUNTRY = new RegExp(`^${COUNTRY}$`, 'u');
const WITH_AREA = new RegExp(`^(?<country>${COUNTRY})0`, 'u');

function isSamePhone(known: string, said: string): boolean {
  // Some write the 0 of the area behind the country, and in Italy everybody does.
  return isEndOf(known.replace(WITH_AREA, '$<country>'), said.replace(WITH_AREA, '$<country>'));
}

/** People leave out the country or the area. A country that the team did not write can make it another number. */
function isEndOf(known: string, said: string): boolean {
  const end = said.replace(/^0+/u, '');
  if (known === said) {
    return true;
  }
  if (said.startsWith('+') || end.length < SHORTEST_PHONE || !known.endsWith(end)) {
    return false;
  }
  // Behind a 0 stands the whole number, so only the country can be missing.
  return !said.startsWith('0') || ONLY_COUNTRY.test(known.slice(0, -end.length));
}

/** Such as facebook.com/camping of facebook.com/camping?ref=1. Another page can be somebody else's. */
function isWithoutEnd(link: string, said: string): boolean {
  return link.split(/[?#]/u, 1).join('') === said;
}
