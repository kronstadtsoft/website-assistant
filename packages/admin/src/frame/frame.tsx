import type { UseQueryResult } from '@tanstack/react-query';
import { Outlet, useParams } from '@tanstack/react-router';
import type { SiteState } from '@website-assistant/core';
import { type ReactNode, useRef, useState } from 'react';
import { words } from '../messages/messages.ts';
import { Waiting } from '../parts/loaded.tsx';
import { Talking } from '../parts/talking.tsx';
import { Gate } from '../sign-in/gate.tsx';
import { useSites } from '../sites/sites-data.ts';
import { Menu } from './menu.tsx';
import { NotFound } from './not-found.tsx';
import { useFocusOnNewPage } from './use-focus-on-new-page.ts';

/** Everything behind the sign-in. The messages are inside it too, because they are only for whoever is signed in. */
export function Panel(): ReactNode {
  return (
    <Gate>
      <Talking>
        <Frame />
      </Talking>
    </Gate>
  );
}

/** The menu, and the page beside it. */
function Frame(): ReactNode {
  const sites = useSites();
  const current = useCurrentSite(sites.data ?? []);
  const page = useRef<HTMLElement>(null);
  useFocusOnNewPage(page);
  return (
    <div className="frame">
      <button type="button" className="skip" onClick={() => page.current?.focus()}>
        {words.general.toContent}
      </button>
      <Menu sites={sites.data ?? []} current={current} />
      <main ref={page} tabIndex={-1}>
        <Page sites={sites} />
      </main>
    </div>
  );
}

/** Only the pages of a site need the sites, and they are drawn while the list of them is still on its way. */
function Page({ sites }: { sites: UseQueryResult<SiteState[]> }): ReactNode {
  const { site } = useParams({ strict: false });
  if (site === undefined || sites.data?.some(({ id }) => id === site) === true) {
    return <Outlet />;
  }
  if (sites.data) {
    return <NotFound />;
  }
  return sites.error === null ? <Outlet /> : <Waiting query={sites} />;
}

/** The site in the address. On a page that is not about one site, the last one stays chosen. */
function useCurrentSite(sites: SiteState[]): SiteState | undefined {
  const { site } = useParams({ strict: false });
  const [last, setLast] = useState(site);
  if (site !== undefined && site !== last) {
    setLast(site);
  }
  return sites.find(({ id }) => id === (site ?? last)) ?? sites[0];
}
