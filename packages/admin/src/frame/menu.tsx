import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import type { SiteState } from '@website-assistant/core';
import { type ReactNode, useEffect, useRef } from 'react';
import { words } from '../messages/messages.ts';
import { useMay, useMe } from '../server/session.ts';

/** First what belongs to one site, then what belongs to the whole installation, and last the person's own account. */
export function Menu({
  sites,
  current,
}: {
  sites: SiteState[];
  current: SiteState | undefined;
}): ReactNode {
  const { person } = useMe();
  const maySet = useMay('settings');
  const bar = useRef<HTMLElement>(null);
  const address = useRouterState({ select: ({ location }) => location.pathname });
  const open = `${current?.id} ${address}`;
  const seen = useRef('');
  useEffect(() => {
    // On a phone the menu is one long line. The page that is open must be in sight, also when the sites come later.
    if (seen.current !== open) {
      seen.current = open;
      bar.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
  }, [open]);
  return (
    <nav ref={bar} aria-label={words.general.menu}>
      {current && (
        <>
          <SiteChooser sites={sites} current={current} />
          <Link to="/sites/$site" params={{ site: current.id }} activeOptions={{ exact: true }}>
            {words.general.overview}
          </Link>
          <Link to="/sites/$site/texts" params={{ site: current.id }}>
            {words.general.texts}
          </Link>
          <Link
            to="/sites/$site/website"
            params={{ site: current.id }}
            search={{}}
            activeOptions={{ includeSearch: false }}
          >
            {words.general.website}
          </Link>
          <Link
            to="/sites/$site/conversations"
            params={{ site: current.id }}
            search={{}}
            activeOptions={{ includeSearch: false }}
          >
            {words.general.conversations}
          </Link>
          {maySet && (
            <>
              <Link to="/sites/$site/look" params={{ site: current.id }}>
                {words.general.look}
              </Link>
              <Link to="/sites/$site/settings" params={{ site: current.id }}>
                {words.general.settings}
              </Link>
            </>
          )}
        </>
      )}
      <Installation />
      <span className="grow" />
      <Link to="/account">{person.name}</Link>
    </nav>
  );
}

function SiteChooser({ sites, current }: { sites: SiteState[]; current: SiteState }): ReactNode {
  const go = useNavigate();
  if (sites.length === 1) {
    return <strong>{current.settings.name}</strong>;
  }
  return (
    <select
      aria-label={words.general.site}
      value={current.id}
      onChange={(event) => {
        void go({ to: '/sites/$site', params: { site: event.target.value } });
      }}
    >
      {sites.map(({ id, settings }) => (
        <option key={id} value={id}>
          {settings.name}
        </option>
      ))}
    </select>
  );
}

function Installation(): ReactNode {
  const maySet = useMay('settings');
  const maySeePeople = useMay('people');
  const maySeeHistory = useMay('audit');
  const maySeeBackups = useMay('backups');
  return (
    <>
      {maySet && <Link to="/ai">{words.general.ai}</Link>}
      {maySeePeople && <Link to="/people">{words.general.people}</Link>}
      {maySet && <Link to="/alerts">{words.general.alerts}</Link>}
      {maySeeHistory && <Link to="/history">{words.general.history}</Link>}
      {maySeeBackups && <Link to="/backups">{words.general.backups}</Link>}
    </>
  );
}
