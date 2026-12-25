import { useParams } from '@tanstack/react-router';
import type { SiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { useAi } from '../ai/ai-data.ts';
import { words } from '../messages/messages.ts';
import { Loaded, Waiting } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { useNow } from '../parts/use-now.ts';
import { useSites } from '../sites/sites-data.ts';
import { Stopped } from '../sites/stopped.tsx';
import { useTexts } from '../texts/texts-data.ts';
import { Usage } from '../usage/usage.tsx';
import { useUsage } from '../usage/usage-data.ts';
import { useWebsite } from '../website/website-data.ts';
import { toDoFor } from './to-do.ts';
import { ToDoList } from './to-do-list.tsx';

/** Where everybody arrives: does the assistant work, and what does it need from them? */
export function OverviewPage(): ReactNode {
  const { site } = useParams({ from: '/panel/sites/$site' });
  return (
    <Page title={words.general.overview}>
      <Stopped site={site} />
      <Loaded query={useSites()}>
        {(all) => {
          const state = all.find(({ id }) => id === site);
          return state && <Overview key={site} site={state} />;
        }}
      </Loaded>
    </Page>
  );
}

function Overview({ site }: { site: SiteState }): ReactNode {
  return (
    <>
      <Needs site={site} />
      <Loaded query={useUsage(site.id)}>
        {({ since, thisMonth }) =>
          since !== null && <Usage site={site} since={since} thisMonth={thisMonth} />
        }
      </Loaded>
    </>
  );
}

/** What somebody should do. Without it, the rest of the page is still there. */
function Needs({ site }: { site: SiteState }): ReactNode {
  const usage = useUsage(site.id);
  const texts = useTexts(site.id);
  const website = useWebsite(site.id);
  const ai = useAi();
  const now = useNow();
  if (usage.data && texts.data && website.data && ai.data) {
    const needs = { ai: ai.data, texts: texts.data, use: usage.data, website: website.data };
    return <ToDoList site={site.id} all={toDoFor(site, needs, now)} />;
  }
  // The rest of the page says it when the usage is missing.
  const missing = [texts, website, ai].find(({ data }) => data === undefined);
  return missing && <Waiting query={missing} />;
}
