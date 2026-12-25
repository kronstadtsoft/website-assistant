// How a question is stored and sent to a model: without what nobody sees, and without personal numbers and addresses.
// It lowers the personal data. It cannot remove all of it.
import type { Personal } from '../contacts/contact.ts';
import { contactsIn, personalIn } from '../contacts/contacts.ts';
import { pathOf, withoutPath } from '../contacts/links.ts';
import { replacePieces } from '../contacts/pieces.ts';
import { visible } from '../shared/plain-text.ts';

export function mask(text: string): { text: string; found: Personal[] } {
  const seen = visible(text).trim();
  const links = contactsIn(seen).filter(({ kind }) => kind === 'link');
  const inLinks: Personal[] = [];
  const open = replacePieces(seen, links, (_, written) => {
    const kinds = kindsIn(pathOf(written));
    inLinks.push(...kinds);
    return kinds.length === 0 ? written : `${withoutPath(written)}/${marksOf(kinds)}`;
  });
  return {
    text: replacePieces(open, personalIn(open), ({ kind }) => marksOf([kind])),
    found: [...new Set([...inLinks, ...kindsIn(open)])],
  };
}

function kindsIn(text: string): Personal[] {
  return [...new Set(personalIn(text).map(({ kind }) => kind))];
}

function marksOf(kinds: Personal[]): string {
  return kinds.map((kind) => `[${kind}]`).join('');
}
