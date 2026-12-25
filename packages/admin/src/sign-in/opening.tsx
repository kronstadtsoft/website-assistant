import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { type Asking, Waiting } from '../parts/loaded.tsx';
import { isRefusedAs } from '../server/refusal.ts';
import { Door } from './door.tsx';

/** While a link is being looked at, and when it could not be. */
export function Opening({ query }: { query: Asking }): ReactNode {
  return isRefusedAs('wrong', query.error) ? (
    <BadLink />
  ) : (
    <Door title={words.welcome.opening}>
      <Waiting query={query} />
    </Door>
  );
}

/** Used, too old, or replaced by a newer one. The server does not say which. */
function BadLink(): ReactNode {
  return (
    <Door title={words.welcome.badLink}>
      <p>{words.welcome.badLinkBody}</p>
      <p>
        <Link to="/">{words.welcome.toSignIn}</Link>
      </p>
    </Door>
  );
}
