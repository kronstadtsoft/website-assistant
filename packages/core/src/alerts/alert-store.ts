import type { Person, Role } from '../people/roles.ts';
import type { AlertKind } from '../shared/values.ts';

/** Something that people should hear of without looking for it. */
export interface Alert {
  /** Made from what happened, to what and when, so that nobody hears twice of the same thing. */
  id: string;
  kind: AlertKind;
  /** Null when it is about the whole installation. */
  site: string | null;
  /** What `kind` leaves open: the cap in USD, the percentage, or the chore. */
  detail: string | null;
  at: number;
}

/** Whom new alerts go to. */
export interface Audience {
  /** The roles of those who get an e-mail, unless they do not want one. Empty when no e-mail can be sent. */
  roles: readonly Role[];
  webhook: boolean;
}

/** One alert on its way to one place. */
export interface Delivery {
  alert: Alert;
  /** Null is the webhook. */
  to: { person: string; email: string } | null;
  /** How often it has failed before. A run that was interrupted is no failure. */
  failures: number;
  /** For so long nobody else gets it. It also tells this time from a later one. */
  until: number;
}

/** What became of an alert at one place. */
export interface Delivered {
  /** Tells it from the others of this alert. */
  id: string;
  /** The name of the person, or null for the webhook. */
  to: string | null;
  state: 'waiting' | 'sent' | 'failed';
  /** The name of the last error. */
  error: string | null;
}

/** As the panel shows it. */
export interface SentAlert extends Alert {
  deliveries: Delivered[];
}

export interface AlertStore {
  /**
   * Those that are new wait for everybody in the audience. Those that are already there stay as they are. `by` is
   * whoever asked for it, and then it is refused as for every change by staff.
   */
  raise: (alerts: Alert[], audience: Audience, by: Person | null) => Promise<void>;
  /**
   * At most so many of those that are due. Nobody else gets them until `until`, and then they are due again unless they
   * were closed. What waits for a person who has none of these roles any more, or wants no alerts, is forgotten.
   */
  take: (run: {
    now: number;
    until: number;
    most: number;
    roles: readonly Role[];
    /** Only this alert, or null for all of them. */
    alert: string | null;
  }) => Promise<Delivery[]>;
  /**
   * Without an error it was sent. With one it is due again at `again`, or never. Nothing changes when somebody else has
   * taken it since.
   */
  close: (
    delivery: Delivery,
    result: { error: string | null; again: number | null },
  ) => Promise<void>;
  /** The newest first. */
  list: (limit: number) => Promise<SentAlert[]>;
  /** Returns how many were deleted. */
  expire: (before: number) => Promise<number>;
}
