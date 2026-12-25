import { Navigate, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Backups } from '../backups/backups.tsx';
import { words } from '../messages/messages.ts';
import { NewSite } from '../new-site/new-site-page.tsx';
import { Waiting } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { useMay } from '../server/session.ts';
import { useSites } from '../sites/sites-data.ts';

/** The first site. The panel starts here. */
export function FirstPage(): ReactNode {
  const sites = useSites();
  const address = useRouterState({ select: ({ location }) => location.pathname });
  // Whoever has already chosen another page in the menu goes there.
  if (!sites.data || address !== '/') {
    return <Waiting query={sites} />;
  }
  const [first] = sites.data;
  return first ? <Navigate to="/sites/$site" params={{ site: first.id }} replace /> : <EmptyPage />;
}

/** While there is nothing at all. An owner may be here to restore a backup into a new installation. */
function EmptyPage(): ReactNode {
  const mayCreate = useMay('settings');
  const mayRestore = useMay('backups');
  return (
    <Page title={words.general.empty}>
      {mayCreate ? <NewSite /> : <p>{words.general.emptyBody}</p>}
      {mayRestore && (
        <section className="part">
          <h2>{words.general.orRestore}</h2>
          <Backups />
        </section>
      )}
    </Page>
  );
}
