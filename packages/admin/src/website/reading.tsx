import { useSearch } from '@tanstack/react-router';
import type { WebsiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { PagesList } from './pages-list.tsx';
import { Progress } from './progress.tsx';
import { usePages } from './website-data.ts';

/** How the reading of a website goes, and what came of each page. */
export function Reading({
  site,
  website,
  address,
}: {
  site: string;
  website: WebsiteState;
  address: string;
}): ReactNode {
  const filter = useSearch({ from: '/panel/sites/$site/website' });
  const pages = usePages(site, website);
  return (
    <>
      <p>
        <a href={address}>{address}</a>
      </p>
      <Progress website={website} />
      {website.skipped > 0 && <p className="notice">{words.website.tooMany(website.skipped)}</p>}
      <Loaded query={pages}>
        {(all) =>
          all.length > 0 && <PagesList site={site} address={address} pages={all} filter={filter} />
        }
      </Loaded>
    </>
  );
}
