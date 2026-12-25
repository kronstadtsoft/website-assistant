import type { WebsiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { useChange } from '../server/use-change.ts';
import { saveWebsite, websiteOf } from './website-data.ts';
import { rulesAbout, switched } from './website-form.ts';

/** Takes one page away from the assistant, or gives it back. Only the settings decide which, and they are what is sent. */
export function LeaveOut({
  site,
  url,
  website: { settings, saved },
}: {
  site: string;
  /** Of the page. */
  url: string;
  website: WebsiteState;
}): ReactNode {
  const change = useChange(saveWebsite, {
    shows: websiteOf(site),
    done: ({ settings: now }) =>
      now && rulesAbout(now, url).length > 0 ? words.website.takenOut : words.website.takenBack,
    otherwise: words.website.notSaved,
    own: { 'not valid': words.website.tooManyRules },
  });
  const next = settings && switched(settings, url);
  return (
    next && (
      <Button
        isBusy={change.isPending}
        onPress={() => change.mutate({ site, expected: saved, settings: next })}
      >
        {rulesAbout(next, url).length > 0 ? words.website.takeOut : words.website.takeBack}
      </Button>
    )
  );
}
