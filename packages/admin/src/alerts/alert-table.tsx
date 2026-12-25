import { Link } from '@tanstack/react-router';
import type { Delivered, SentAlert } from '@website-assistant/core';
import { alertText } from '@website-assistant/core/alert-text';
import type { ReactNode } from 'react';
import { day } from '../messages/format.ts';
import { locale, words } from '../messages/messages.ts';
import { State, type Tone } from '../parts/state.tsx';
import { useSites } from '../sites/sites-data.ts';

/** Only what somebody should look at has a colour. */
const TONES: Record<Delivered['state'], Tone> = { sent: 'none', waiting: 'wait', failed: 'bad' };

export function AlertTable({ alerts }: { alerts: SentAlert[] }): ReactNode {
  if (alerts.length === 0) {
    return <p className="soft">{words.alerts.none}</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>{words.alerts.what}</th>
          <th className="end">{words.alerts.when}</th>
        </tr>
      </thead>
      <tbody>
        {alerts.map((alert) => (
          <tr key={alert.id}>
            <td>
              <OneAlert alert={alert} />
            </td>
            <td className="end soft">{day(alert.at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OneAlert({ alert }: { alert: SentAlert }): ReactNode {
  const { data: sites } = useSites();
  const { title, body } = alertText(locale, alert);
  const name = sites?.find(({ id }) => id === alert.site)?.settings.name;
  return (
    <>
      {alert.site === null ? (
        <strong>{title}</strong>
      ) : (
        <Link to="/sites/$site" params={{ site: alert.site }}>
          {`${name ?? alert.site}: ${title}`}
        </Link>
      )}
      <p>{body}</p>
      {alert.deliveries.length === 0 ? (
        <p className="soft">{words.alerts.nobody}</p>
      ) : (
        <div className="states">
          {alert.deliveries.map(({ id, to, state, error }) => (
            <State key={id} tone={TONES[state]}>
              {words.alerts.states[state](to ?? words.alerts.webhook, error ?? '')}
            </State>
          ))}
        </div>
      )}
    </>
  );
}
