// The alerts of the last weeks, and who gets them. Each person decides about their own e-mail only.
import type { SentAlert } from '../alerts/alert-store.ts';
import type { Alerts } from '../alerts/alerts.ts';
import { lateChores } from '../chores/late.ts';
import type { Database } from '../database.ts';
import type { Clock } from '../shared/time.ts';
import { type Chore, PAGE_SIZE } from '../shared/values.ts';
import type { AtWork } from './staff.ts';

interface AlertState {
  channels: Alerts['channels'];
  /** Whether this person gets them by e-mail. */
  wanted: boolean;
  /** What the timer should do and does not. When it does nothing at all, nobody gets an alert about it. */
  late: Chore[];
  /** The newest first. */
  newest: SentAlert[];
}

export interface AlertDesk {
  state: () => Promise<AlertState>;
  want: (wanted: boolean) => Promise<void>;
  /** The state says what became of it. */
  test: () => Promise<void>;
}

export interface AlertDeskDeps {
  alerts: Alerts;
  database: Pick<Database, 'alerts' | 'people' | 'chores'>;
  clock: Clock;
}

export function createAlertDesk(
  { alerts, database, clock }: AlertDeskDeps,
  { person, need, act }: AtWork,
): AlertDesk {
  return {
    async state() {
      need('settings');
      const [newest, me, late] = await Promise.all([
        database.alerts.list(PAGE_SIZE),
        database.people.read(person.id),
        lateChores(database.chores, clock.now()),
      ]);
      return { channels: alerts.channels, wanted: me?.wantsAlerts ?? false, late, newest };
    },
    want: async (wanted) => database.people.wantAlerts(act('settings'), wanted),
    async test() {
      need('settings');
      await alerts.test(person);
    },
  };
}
