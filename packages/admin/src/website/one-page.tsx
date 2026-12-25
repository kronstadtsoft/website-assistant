import { Link, Navigate, useParams } from '@tanstack/react-router';
import type { WebsiteSettings, WholePage } from '@website-assistant/core';
import { blocksOf } from '@website-assistant/core/parts';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Loaded, Waiting } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { isClosed } from '../server/refusal.ts';
import { useMay } from '../server/session.ts';
import { Stopped } from '../sites/stopped.tsx';
import { LeaveOut } from './leave-out.tsx';
import { readable } from './page-name.ts';
import { PageState } from './page-state.tsx';
import { usePage, useWebsite } from './website-data.ts';
import { rulesAbout } from './website-form.ts';

/** One page of the website, with its text as the assistant sees it. */
export function OnePage(): ReactNode {
  const { site, id } = useParams({ from: '/panel/sites/$site/website/$id' });
  return <One key={`${site} ${id}`} site={site} id={id} />;
}

function One({ site, id }: { site: string; id: string }): ReactNode {
  const website = useWebsite(site);
  const page = usePage({ site, id }, website.data);
  const mayWrite = useMay('knowledge');
  const isGone = isClosed(page.error);
  const found = isGone || isClosed(website.error) ? undefined : page.data;
  if (found && found.site !== site) {
    // The address names another site than the one that has this page.
    return <Navigate to="/sites/$site/website/$id" params={{ site: found.site, id }} replace />;
  }
  return (
    <Page
      title={found ? nameOf(found) : words.website.page}
      actions={
        mayWrite &&
        found &&
        website.data && <LeaveOut site={site} url={found.url} website={website.data} />
      }
    >
      <Stopped site={site} />
      <Loaded query={website}>
        {({ settings, saved }) => (
          <Loaded query={page}>
            {(one) =>
              // What was used under other settings says nothing about now. The name and the button above stay.
              one.saved === saved ? (
                <Whole page={one} settings={settings} />
              ) : (
                <Waiting query={page} />
              )
            }
          </Loaded>
        )}
      </Loaded>
      {isGone && (
        <p>
          <Link to="/sites/$site/website" params={{ site }}>
            {words.website.all}
          </Link>
        </p>
      )}
    </Page>
  );
}

function nameOf({ title, url }: WholePage): string {
  return title ?? readable(url);
}

function Whole({
  page,
  settings,
}: {
  page: WholePage;
  settings: WebsiteSettings | null;
}): ReactNode {
  const { url, state, body } = page;
  return (
    <>
      <PageState page={page} />
      <p>
        <a href={url}>{readable(url)}</a>
      </p>
      {state !== 'read' && <p>{explanationOf(state, settings ? rulesAbout(settings, url) : [])}</p>}
      {body !== null && (
        <article className="reading">
          <p className="soft">{datesOf(page)}</p>
          {blocksOf(body).map(({ at, level, words: said }) =>
            level > 0 ? (
              <h2 key={at}>{said}</h2>
            ) : (
              <p key={at} className="long">
                {said}
              </p>
            ),
          )}
        </article>
      )}
    </>
  );
}

/** What came of the last try, and what can be done. */
function explanationOf(state: Exclude<WholePage['state'], 'read'>, rules: string[]): string {
  return state === 'left out' && rules.length > 0
    ? words.website.leftOutBy(rules)
    : words.website.explained[state];
}

function datesOf({ readAt, changedAt }: WholePage): string {
  return [
    readAt === null ? [] : words.website.readAt(day(readAt)),
    changedAt === null ? [] : words.website.changedAt(day(changedAt)),
  ]
    .flat()
    .join('. ');
}
