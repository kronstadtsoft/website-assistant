// Tells people outside the panel what needs them. Each alert waits in the database until it is sent, so none is lost
// when a mail server is away for an hour or a run is interrupted. At worst somebody gets one twice.

import { may, type Person, type Role } from '../people/roles.ts';
import { allDone } from '../shared/all-done.ts';
import { LEASE } from '../shared/lease.ts';
import type { Ids } from '../shared/secrets.ts';
import { type Clock, MINUTE } from '../shared/time.ts';
import { LOCALES, ROLES } from '../shared/values.ts';
import type { SiteState, SiteStore } from '../site/site-store.ts';
import { errorName } from '../trace/failure.ts';
import type { AlertStore, Delivery } from './alert-store.ts';
import { alertText } from './alert-text.ts';
import type { Message, Notifiers } from './notifier.ts';
import { findTrouble, type TroubleDeps } from './trouble.ts';

export interface Alerts {
  /** Which ways out this installation has. */
  channels: { email: boolean; webhook: boolean };
  /** Finds what is wrong now, and sends what is due. Returns how many messages it tried to send. */
  work: () => Promise<number>;
  /** Sends one to everybody who gets alerts, at once. */
  test: (by: Person) => Promise<void>;
}

export interface AlertDeps extends TroubleDeps {
  sites: SiteStore;
  alerts: AlertStore;
  notifiers: Notifiers;
  /** Where the panel is. */
  panel: string;
  clock: Clock;
  ids: Ids;
}

/** Then nobody tries again. With these pauses that is after seven hours. */
const MAX_TRIES = 5;
/** After the first try that failed. Each pause is so many times longer than the one before. */
const FIRST_PAUSE_MINUTES = 5;
const LONGER = 4;
/** A platform allows only so many requests to the outside in one run. */
const AT_ONCE = 20;

/** Those who can do something about it. */
const ROLES_TOLD: readonly Role[] = ROLES.filter((role) => may({ role }, 'settings'));

export function createAlerts(deps: AlertDeps): Alerts {
  const { alerts, notifiers, clock, ids } = deps;
  const channels = { email: notifiers.email !== null, webhook: notifiers.webhook !== null };
  const audience = { roles: channels.email ? ROLES_TOLD : [], webhook: channels.webhook };

  async function deliver(sites: SiteState[], alert: string | null): Promise<number> {
    const now = clock.now();
    const run = { now, until: now + LEASE, most: AT_ONCE, roles: ROLES_TOLD, alert };
    const due = await alerts.take(run);
    await allDone(
      due.map(async (delivery) => {
        const error = await tryToSend(notifiers, delivery, messageOf(delivery, sites, deps.panel));
        const again = error === null ? null : nextTry(delivery.failures + 1, clock.now());
        await alerts.close(delivery, { error, again });
      }),
    );
    return due.length;
  }

  return {
    channels,
    async work() {
      const sites = await deps.sites.list();
      const trouble = await findTrouble(deps, sites, clock.now());
      if (trouble.length > 0) {
        await alerts.raise(trouble, audience, null);
      }
      return deliver(sites, null);
    },
    async test(by) {
      const id = `test/${ids.id()}`;
      const alert = { id, kind: 'test', site: null, detail: null, at: clock.now() } as const;
      await alerts.raise([alert], audience, by);
      await deliver([], id);
    },
  };
}

function nextTry(failures: number, now: number): number | null {
  return failures < MAX_TRIES
    ? now + FIRST_PAUSE_MINUTES * MINUTE * LONGER ** (failures - 1)
    : null;
}

/** Returns the name of the error, or null when it was sent. */
async function tryToSend(
  { email, webhook }: Notifiers,
  { to }: Delivery,
  message: Message,
): Promise<string | null> {
  const send = to === null ? webhook : email && (async (sent: Message) => email(to.email, sent));
  if (send === null) {
    return 'no longer set';
  }
  try {
    await send(message);
    return null;
  } catch (error) {
    return errorName(error);
  }
}

/** In the language of the site. What is about the whole installation is in that of its first site. */
function messageOf({ alert }: Delivery, sites: SiteState[], panel: string): Message {
  const site = sites.find(({ id }) => id === alert.site);
  const locale = (site ?? sites[0])?.settings.locale ?? LOCALES[0];
  const { title, body } = alertText(locale, alert);
  const link = alert.site === null ? `${panel}/alerts` : `${panel}/sites/${alert.site}`;
  return {
    subject: site ? `${site.settings.name}: ${title}` : title,
    text: `${body}\n\n${link}`,
  };
}
