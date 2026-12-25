import { choreName } from '@website-assistant/core/alert-text';
import type { ReactNode } from 'react';
import { Only } from '../frame/only.tsx';
import { locale, words } from '../messages/messages.ts';
import { Button } from '../parts/button.tsx';
import { Loaded } from '../parts/loaded.tsx';
import { Page } from '../parts/page.tsx';
import { useChange } from '../server/use-change.ts';
import { AlertTable } from './alert-table.tsx';
import { ALERTS, type AlertState, sendTestAlert, useAlerts, wantAlerts } from './alerts-data.ts';

/** What needed somebody in the last weeks, and who heard of it. */
export function AlertsPage(): ReactNode {
  return (
    <Only right="settings">
      <Alerts />
    </Only>
  );
}

function Alerts(): ReactNode {
  const alerts = useAlerts();
  const { email = false, webhook = false } = alerts.data?.channels ?? {};
  return (
    <Page title={words.general.alerts} actions={(email || webhook) && <Test />}>
      <Loaded query={alerts}>
        {({ late, wanted, newest }) => (
          <>
            {late.length > 0 && <Late chores={late} />}
            {!email && !webhook && <p className="notice">{words.alerts.nowhere}</p>}
            {email && <Mine wanted={wanted} />}
            <AlertTable alerts={newest} />
          </>
        )}
      </Loaded>
    </Page>
  );
}

function Test(): ReactNode {
  const test = useChange(sendTestAlert, {
    shows: ALERTS,
    done: words.alerts.tested,
    otherwise: words.general.notDone,
  });
  return (
    <Button isBusy={test.isPending} onPress={() => test.mutate()}>
      {words.alerts.test}
    </Button>
  );
}

function Late({ chores }: { chores: AlertState['late'] }): ReactNode {
  return (
    <section className="notice">
      <h2>{words.alerts.late}</h2>
      <ul>
        {chores.map((chore) => (
          <li key={chore}>{choreName(locale, chore)}</li>
        ))}
      </ul>
      <p>{words.alerts.lateBody}</p>
    </section>
  );
}

function Mine({ wanted }: { wanted: boolean }): ReactNode {
  const change = useChange(wantAlerts, {
    shows: ALERTS,
    done: (wants) => (wants ? words.alerts.started : words.alerts.stopped),
    otherwise: words.general.notDone,
  });
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={change.isPending ? change.variables : wanted}
        aria-disabled={change.isPending}
        onChange={() => change.mutate(!wanted)}
      />
      {words.alerts.mine}
    </label>
  );
}
