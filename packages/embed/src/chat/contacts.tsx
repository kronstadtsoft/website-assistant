import type { PublicSite } from '@website-assistant/core';
import type { JSX } from 'preact';

interface ContactsProps {
  contacts: PublicSite['contacts'];
  label: string;
}

export function Contacts({ contacts, label }: ContactsProps): JSX.Element | null {
  if (contacts.length === 0) {
    return null;
  }
  return (
    <ul class="contacts" aria-label={label}>
      {contacts.map(({ href, label: name }) => {
        // A call or an e-mail must not open an empty tab, and it cannot start inside the iframe.
        const isPage = href.startsWith('https:');
        return (
          <li key={href}>
            <a
              href={href}
              target={isPage ? '_blank' : '_top'}
              rel={isPage ? 'noreferrer' : undefined}
            >
              {name}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
