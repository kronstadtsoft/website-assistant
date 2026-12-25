import { Link } from '@tanstack/react-router';
import type { SiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { words } from '../messages/messages.ts';
import { AskButton } from '../parts/ask-button.tsx';
import { useMay } from '../server/session.ts';
import { useChange } from '../server/use-change.ts';
import { SITES, turnOff } from '../sites/sites-data.ts';
import { DeleteSite } from './delete-site.tsx';

/** What is about the assistant as a whole. It happens at once, so it stands outside the form. */
export function OtherActions({ site }: { site: SiteState }): ReactNode {
  const mayDelete = useMay('deletion');
  const stop = useChange(turnOff, {
    shows: SITES,
    done: words.settings.turnedOff,
    otherwise: words.general.notDone,
  });
  return (
    <section className="part">
      <h2>{words.settings.others}</h2>
      <div className="row">
        {site.version !== null && (
          <AskButton
            isBusy={stop.isPending}
            question={words.settings.turnOffAsk}
            onYes={() => stop.mutate(site)}
          >
            {words.settings.turnOff}
          </AskButton>
        )}
        <Link className="button" to="/new">
          {words.newSite.add}
        </Link>
        {mayDelete && <DeleteSite site={site} />}
      </div>
    </section>
  );
}
