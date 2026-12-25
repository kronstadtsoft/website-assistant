import type { ReactNode } from 'react';
import { useAi } from '../ai/ai-data.ts';
import { Only } from '../frame/only.tsx';
import { words } from '../messages/messages.ts';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { firstModels } from './first-settings.ts';
import { NewSiteForm } from './new-site-form.tsx';

export function NewSitePage(): ReactNode {
  return (
    <Only right="settings">
      <Page title={words.newSite.title}>
        <NewSite />
      </Page>
    </Only>
  );
}

/** Asks only for what nobody can guess. */
export function NewSite(): ReactNode {
  const ai = useAi();
  return (
    <Loaded query={ai}>
      {(state) => {
        const models = firstModels(state);
        return models && <NewSiteForm models={models} />;
      }}
    </Loaded>
  );
}
