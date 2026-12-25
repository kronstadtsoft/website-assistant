// What a way of signing in needs from the database: passkeys, sessions and links.
import type { Act } from '../audit/audit.ts';
import type { Link } from './people-store.ts';
import type { Person } from './roles.ts';

export interface Passkey {
  /** The identifier that the browser gave it. */
  id: string;
  name: string;
  publicKey: string;
  /** How often it was used, if the device counts. Many always say 0. */
  signCount: number;
  transports: string[];
  createdAt: number;
}

export interface NewSession {
  id: string;
  tokenHash: string;
  /** Such as "Firefox on Windows". For the audit log. */
  browser: string | null;
  startedAt: number;
  expiresAt: number;
}

export interface Session {
  id: string;
  person: Person;
  /** With which it began. */
  passkey: string;
  startedAt: number;
}

/** What somebody changes about how they sign in themself. It counts only while the session in which they ask is there. */
export interface OwnAct extends Act {
  session: string;
}

/** Whom a link lets in. */
export interface Linked {
  id: string;
  name: string;
  email: string;
}

/** The person whom `linked` found, with the link that they opened. */
export interface Invited {
  person: { id: string; name: string };
  linkHash: string;
}

export interface SignInStore {
  /** Null when the session is over, or when the person may no longer come in. */
  session: (tokenHash: string, now: number) => Promise<Session | null>;
  linked: (linkHash: string, now: number) => Promise<Linked | null>;
  /**
   * Uses the link: the passkey is theirs, they are admitted, and the session begins.
   * Refused as 'not found' when the link was used meanwhile, as 'taken' when this passkey is there already.
   */
  join: (who: Invited, passkey: Passkey, session: NewSession) => Promise<void>;
  /** Uses the link for somebody who signs in elsewhere, such as at Cloudflare Access. `entry` is for the audit log. */
  admit: (who: Invited, entry: { id: string; at: number }) => Promise<void>;

  passkey: (id: string) => Promise<(Passkey & { person: Person }) | null>;
  passkeysOf: (person: string) => Promise<Passkey[]>;
  /** Refused as 'not allowed' when the passkey or the person's access is gone, or when the count shows a copied passkey. */
  enter: (
    passkey: { id: string; signCount: number; person: Person },
    session: NewSession,
  ) => Promise<void>;
  /** The sessions that began with it end too, and so does a link for another device. Refused as 'changed' for the last one, as 'not found' for one of somebody else. */
  removePasskey: (act: OwnAct, id: string) => Promise<void>;
  /** A link for another device of the same person. */
  linkDevice: (act: OwnAct, link: Link) => Promise<void>;
  leave: (session: string) => Promise<void>;

  /** `person` is null while nobody knows who is signing in. */
  keepChallenge: (challenge: { id: string; person: string | null; until: number }) => Promise<void>;
  /** Each challenge can be taken once. */
  takeChallenge: (id: string, now: number) => Promise<{ person: string | null } | null>;

  /** For a company sign-in that has already checked the address. Null when nobody with it was admitted. */
  byEmail: (email: string) => Promise<Person | null>;
  /** Deletes what is over. Returns how much. */
  expire: (now: number) => Promise<number>;
}
