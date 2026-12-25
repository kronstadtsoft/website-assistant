import { useParams } from '@tanstack/react-router';
import type { WebsiteState } from '@website-assistant/core';
import { type ReactNode, useState } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { isClosed } from '../server/refusal.ts';
import { useMay } from '../server/session.ts';
import { useChange } from '../server/use-change.ts';
import { useSites } from '../sites/sites-data.ts';
import { Stopped } from '../sites/stopped.tsx';
import { FirstWebsite } from './first-website.tsx';
import { Reading } from './reading.tsx';
import { readNow, useWebsite, websiteOf } from './website-data.ts';
import { WebsiteDialog } from './website-dialog.tsx';

/** The website that the assistant reads by itself, and what it has from there. */
export function WebsitePage(): ReactNode {
  const { site } = useParams({ from: '/panel/sites/$site/website' });
  return <OfSite key={site} site={site} />;
}

function OfSite({ site }: { site: string }): ReactNode {
  const website = useWebsite(site);
  const { data: now, error } = website;
  // As it was when somebody began to change it. What they typed stays, also when a colleague stops the reading.
  const [open, setOpen] = useState<WebsiteState | null>(null);
  return (
    <Page
      title={words.general.website}
      actions={
        now?.settings &&
        !isClosed(error) && <Actions site={site} website={now} onChange={() => setOpen(now)} />
      }
    >
      <Stopped site={site} />
      <Loaded query={website}>
        {(state) =>
          state.settings ? (
            <Reading site={site} website={state} address={state.settings.address} />
          ) : (
            <NoWebsite site={site} website={state} />
          )
        }
      </Loaded>
      {now && open?.settings && (
        <WebsiteDialog
          key={open.saved}
          site={site}
          expected={open.saved}
          settings={open.settings}
          onAgain={now.saved === open.saved ? null : () => setOpen(now)}
          onClose={() => setOpen(null)}
        />
      )}
    </Page>
  );
}

function NoWebsite({ site: id, website }: { site: string; website: WebsiteState }): ReactNode {
  const mayWrite = useMay('knowledge');
  const sites = useSites();
  const [origin = ''] = sites.data?.find((one) => one.id === id)?.settings.origins ?? [];
  return (
    <>
      <p className="lead">{words.website.lead}</p>
      {mayWrite ? (
        <FirstWebsite site={id} website={website} guess={origin} />
      ) : (
        <p className="soft">{words.website.none}</p>
      )}
    </>
  );
}

function Actions({
  site,
  website: { saved, isAtWork },
  onChange,
}: {
  site: string;
  website: WebsiteState;
  onChange: () => void;
}): ReactNode {
  const mayWrite = useMay('knowledge');
  const read = useChange(readNow, {
    shows: websiteOf(site),
    done: words.website.soon,
    otherwise: words.general.notDone,
  });
  return (
    mayWrite && (
      <>
        <Button
          disabled={isAtWork}
          isBusy={read.isPending}
          onPress={() => read.mutate({ site, expected: saved })}
        >
          {words.website.readNow}
        </Button>
        <Button onPress={onChange}>{words.website.change}</Button>
      </>
    )
  );
}
