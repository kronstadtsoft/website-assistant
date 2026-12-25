import type { SiteState } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { money } from '../messages/format.ts';
import { words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { useMay } from '../server/session.ts';
import { useChange } from '../server/use-change.ts';
import { SITES, turnOn, useSites } from './sites-data.ts';

/** Under the title of the pages of a site, while its assistant is off. */
export function Stopped({ site: id }: { site: string }): ReactNode {
  const site = useSites().data?.find((one) => one.id === id);
  return site?.version === null && <StartHere key={id} site={site} />;
}

/** The assistant answers nobody until somebody has looked at its settings and turned it on. */
function StartHere({ site }: { site: SiteState }): ReactNode {
  const mayStart = useMay('settings');
  const start = useChange(turnOn, {
    shows: SITES,
    done: words.general.settingsUsed,
    otherwise: words.general.notDone,
  });
  const { name, origins, contacts, caps } = site.settings;
  const people = contacts.map(({ label, href }) => `${label} (${href})`);
  return (
    <section className="notice stopped">
      <h2>{words.general.stopped}</h2>
      <p>{site.before === null ? words.general.stoppedBody : words.general.stoppedAfterRestore}</p>
      <dl>
        <dt>{words.general.name}</dt>
        <dd>{name}</dd>
        <dt>{words.general.addresses}</dt>
        <dd>{origins.join(', ') || words.general.none}</dd>
        <dt>{words.general.contacts}</dt>
        <dd>{people.join(', ') || words.general.none}</dd>
        <dt>{words.general.limits}</dt>
        <dd>{words.general.limit(money(caps.day), money(caps.month))}</dd>
      </dl>
      {mayStart && (
        <div>
          <Button isBusy={start.isPending} onPress={() => start.mutate(site)}>
            {words.general.startWithThese}
          </Button>
        </div>
      )}
    </section>
  );
}
