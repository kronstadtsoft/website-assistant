// A page of the website can hold what a stranger wrote there, such as a comment. So nobody gets a phone number, an
// address, a link or an account that only the website has: not the visitors, and not the models either.
import type { Contact } from '../contacts/contact.ts';
import { contactsIn, contactsWith, personalIn } from '../contacts/contacts.ts';
import { destinationOf, hasDetour, hostOf, pathOf } from '../contacts/links.ts';
import { replacePieces } from '../contacts/pieces.ts';
import { isSame } from '../contacts/same.ts';
import type { PublishedText, TextName } from '../knowledge/text-store.ts';
import { visible } from '../shared/plain-text.ts';
import { UNCONFIRMED } from '../shared/values.ts';
import type { SiteSettings } from '../site/settings.ts';

export interface Trust {
  /** The same text, with a mark in place of each contact that the team has not confirmed. */
  hidden: (text: string) => string;
  /** The first contact of a text that the team has not confirmed, or null. */
  strangerIn: (text: string) => string | null;
  /** The texts by the team that confirm the contacts of this one. When they are gone, it must not be shown any more. */
  behind: (text: string) => TextName[];
}

/** A link can have another one in it, such as where somebody goes on after they sign in. Nobody needs more than that. */
const MOST_NESTED = 2;

/** By the settings, by the texts of the team, or because it belongs to the site itself. */
export function createTrust(
  { contacts, origins }: Pick<SiteSettings, 'contacts' | 'origins'>,
  texts: PublishedText[],
): Trust {
  const inSettings = contacts.flatMap(({ label, href }) => contactsIn(visible(`${label} ${href}`)));
  const pages = texts.flatMap(({ kind, url }) => (kind === 'page' && url !== null ? url : []));
  const hosts = new Set([...origins, ...pages].map((address) => hostOf(destinationOf(address))));
  /** Read when somebody asks for them, because most answers name no contact. */
  let byTeam: TeamText[] | null = null;

  function contactsOf(text: string): Contact[] {
    return contactsWith((phone) => proofOf(phone, '', 0) !== null, text);
  }
  /** The texts by the team that a contact comes from: none when it is always known. Null when nobody has confirmed it. */
  function proofOf(contact: Contact, written: string, nested: number): TextName[] | null {
    if (contact.kind === 'link' && hasDetour(written)) {
      return null;
    }
    return inSettings.some((known) => isSame(known, contact))
      ? []
      : (ownProofOf(contact, written, nested) ?? teamProofOf(contact));
  }
  /**
   * Whoever has a domain also has what is below it, and its mailboxes. But anybody can write one that is not there, with
   * the number of somebody else before the domain, or any contact of theirs behind it.
   */
  function ownProofOf(
    { kind, value }: Contact,
    written: string,
    nested: number,
  ): TextName[] | null {
    if ((kind !== 'email' && kind !== 'link') || nested === MOST_NESTED) {
      return null;
    }
    const before = beforeOwn(kind === 'link' ? hostOf(value) : value, hosts);
    if (before === null) {
      return null;
    }
    const behind = kind === 'link' ? pathOf(written) : '';
    const proofs = [
      ...proofsOf(personalIn(before), before, nested + 1),
      ...proofsOf(contactsOf(behind), behind, nested + 1),
    ].map(({ proof }) => proof);
    return proofs.includes(null) ? null : proofs.flatMap((proof) => proof ?? []);
  }
  function teamProofOf(contact: Contact): TextName[] | null {
    byTeam ??= contactsOfTeam(texts);
    const found = byTeam.find((one) => one.contacts.some((known) => isSame(known, contact)));
    return found ? [found.text] : null;
  }
  function proofsOf(
    found: Contact[],
    text: string,
    nested: number,
  ): { contact: Contact; proof: TextName[] | null }[] {
    return found.map((contact) => ({
      contact,
      proof: proofOf(contact, text.slice(contact.start, contact.end), nested),
    }));
  }

  return {
    hidden: (text) =>
      replacePieces(text, contactsOf(text), (contact, written) =>
        contact.isUnsure === true || proofOf(contact, written, 0) !== null ? written : UNCONFIRMED,
      ),
    strangerIn: (text) =>
      text.includes(UNCONFIRMED)
        ? UNCONFIRMED
        : (proofsOf(contactsOf(text), text, 0).find(({ proof }) => proof === null)?.contact.value ??
          null),
    behind: (text) => [
      ...new Set(proofsOf(contactsOf(text), text, 0).flatMap(({ proof }) => proof ?? [])),
    ],
  };
}

interface TeamText {
  text: PublishedText;
  contacts: Contact[];
}

function contactsOfTeam(texts: PublishedText[]): TeamText[] {
  return texts
    .filter(({ kind }) => kind === 'text')
    .map((text) => ({
      text,
      contacts: contactsIn(visible(`${text.title}\n${text.body}\n${text.url ?? ''}`)),
    }))
    .filter(({ contacts }) => contacts.length > 0);
}

/** What stands before a domain of the site: the name of a mailbox, or of what is below it. Null for another domain. */
function beforeOwn(place: string, hosts: ReadonlySet<string>): string | null {
  const parts = place.replace('@', ' .').split('.');
  const from = parts.findIndex((_, index) => hosts.has(parts.slice(index).join('.')));
  return from === -1 ? null : parts.slice(0, from).join('.');
}
