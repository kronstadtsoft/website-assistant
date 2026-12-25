import {
  ALERT_KINDS,
  type Alert,
  type AlertStore,
  type Audience,
  type Delivered,
  type Role,
  type SentAlert,
} from '@website-assistant/core';
import { z } from 'zod';
import type { Row } from '../row.ts';
import { insertWhen, list, read, type Sql, type Statement, sql, write } from '../sql.ts';
import { allowed } from './act.ts';
import { siteIsThere } from './site-rows.ts';

const Kind = z.enum(ALERT_KINDS);
/** Stands in the place of a person. No identifier of a person looks like this. */
const WEBHOOK = 'webhook';

export function createAlertStore(db: Sql, workspace: string): AlertStore {
  return {
    ...deliveries(db, workspace),

    async raise(alerts, audience, by) {
      await write(
        db,
        ...(by ? allowed(workspace, by) : []),
        ...alerts.flatMap((alert) => raised(workspace, alert, audience)),
      );
    },

    async list(limit) {
      const newest = sql`select id from alert where workspace = ${workspace}
        order by at desc, id desc limit ${limit}`;
      const [alerts, sent] = await read(
        db,
        sql`select * from alert where workspace = ${workspace} and id in (${newest})
          order by at desc, id desc`,
        sql`select alert, recipient, name, due, error from alert_delivery
          where workspace = ${workspace} and alert in (${newest})
          order by name is null, name, recipient`,
      );
      return alerts.map((row): SentAlert => {
        const alert = alertOf(row);
        const its = sent.filter((delivery) => delivery.text('alert') === alert.id);
        return { ...alert, deliveries: its.map((delivery) => deliveredOf(delivery)) };
      });
    },

    async expire(before) {
      const [gone] = await write(
        db,
        sql`delete from alert where workspace = ${workspace} and at < ${before} returning id`,
      );
      return gone.length;
    },
  };
}

function deliveries(db: Sql, workspace: string): Pick<AlertStore, 'take' | 'close'> {
  return {
    async take({ now, until, most, roles, alert }) {
      // Named in each part of a statement, so that no index is left out.
      const its = alert === null ? sql`` : sql`and alert_delivery.alert = ${alert}`;
      const due = sql`alert_delivery where workspace = ${workspace} and due <= ${now} ${its}`;
      const first = sql`(alert_delivery.alert, alert_delivery.recipient) in (
        select alert, recipient from ${due} order by due, alert, recipient limit ${most}
      ) ${its}`;
      const [, taken] = await write(
        db,
        sql`delete from ${due} and recipient <> ${WEBHOOK}
          and recipient not in (select id from ${whoWants(workspace, roles)})`,
        sql`select alert.*, alert_delivery.recipient, alert_delivery.failures, person.email
          from alert_delivery
          join alert on alert.workspace = alert_delivery.workspace and alert.id = alert_delivery.alert
          left join person on person.workspace = alert_delivery.workspace
            and person.id = alert_delivery.recipient
          where alert_delivery.workspace = ${workspace} and ${first}
          order by alert.at, alert.id, alert_delivery.recipient`,
        sql`update alert_delivery set due = ${until}
          where workspace = ${workspace} and ${first}`,
      );
      return taken.map((row) => {
        const email = row.textOrNull('email');
        return {
          alert: alertOf(row),
          to: email === null ? null : { person: row.text('recipient'), email },
          failures: row.number('failures'),
          until,
        };
      });
    },

    async close({ alert, to, until, failures }, { error, again }) {
      const failed = error === null ? 0 : 1;
      await write(
        db,
        sql`update alert_delivery
            set due = ${again}, error = ${error}, failures = ${failures + failed}
          where workspace = ${workspace} and alert = ${alert.id}
            and recipient = ${to?.person ?? WEBHOOK} and due = ${until}
            and failures = ${failures}`,
      );
    },
  };
}

/** Everybody with one of these roles who has come in and has not said that they want no alerts. */
function whoWants(workspace: string, roles: readonly Role[]): Statement {
  // PostgreSQL knows no empty list.
  const isOne = roles.length === 0 ? sql`1 = 0` : sql`person.role in (${list(roles)})`;
  return sql`person where person.workspace = ${workspace} and ${isOne}
    and person.admitted = 1 and person.wants_alerts = 1`;
}

/** First whom it goes to, and then the alert itself: once it is there, nobody is added. Nothing about a deleted site. */
function raised(
  workspace: string,
  { id, at, ...alert }: Alert,
  { roles, webhook }: Audience,
): Statement[] {
  const isThere = alert.site === null ? sql`1 = 1` : siteIsThere(workspace, alert.site);
  const isNew = sql`${isThere} and not exists (
    select 1 from alert where alert.workspace = ${workspace} and alert.id = ${id}
  )`;
  const add = sql`insert into alert_delivery (workspace, alert, recipient, name, failures, due)`;
  const people = sql`${add} select ${workspace}, ${id}, person.id, person.name, 0, ${at}
    from ${whoWants(workspace, roles)} and ${isNew}`;
  const hook = sql`${add} select ${workspace}, ${id}, ${WEBHOOK}, null, 0, ${at} where ${isNew}`;
  return [
    people,
    ...(webhook ? [hook] : []),
    insertWhen(isNew, 'alert', { workspace, id, at, ...alert }),
  ];
}

function alertOf(row: Row): Alert {
  return {
    id: row.text('id'),
    kind: Kind.parse(row.text('kind')),
    site: row.textOrNull('site'),
    detail: row.textOrNull('detail'),
    at: row.number('at'),
  };
}

function deliveredOf(row: Row): Delivered {
  const error = row.textOrNull('error');
  const ended = error === null ? 'sent' : 'failed';
  return {
    id: row.text('recipient'),
    to: row.textOrNull('name'),
    state: row.numberOrNull('due') === null ? ended : 'waiting',
    error,
  };
}
