// The two ways into the panel: a passkey, or a link with which somebody makes one.

import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import {
  type Clock,
  DAY,
  hashOf,
  type Ids,
  type NewSession,
  type Session,
  type SignInStore,
} from '@website-assistant/core';
import { isUsed, openedBy } from '../link.ts';
import {
  challengeIn,
  TIME_TO_ANSWER,
  type ToEnter,
  type ToMake,
  type Webauthn,
} from './webauthn.ts';

const SESSION_DAYS = 7;
/** After this, they use their passkey again. */
export const SESSION = SESSION_DAYS * DAY;

export interface SignInDeps {
  store: SignInStore;
  webauthn: Webauthn;
  clock: Clock;
  ids: Ids;
}

/** `browser` is what a session is known by, such as "Firefox, Windows". The tokens are for a cookie. */
export interface SignIn {
  /** What the browser needs to ask for a passkey. */
  begin: () => Promise<ToEnter>;
  /** Returns the token of the new session, or null when the passkey lets nobody in. */
  enter: (answer: AuthenticationResponseJSON, browser: string | null) => Promise<string | null>;
  /** Whom the link is for, and what their browser needs to make a passkey. Null when it no longer works. */
  openLink: (token: string) => Promise<{ name: string; options: ToMake } | null>;
  /** Uses the link. Returns the token of the new session, or null when it no longer works. */
  join: (
    token: string,
    answer: RegistrationResponseJSON,
    browser: string | null,
  ) => Promise<string | null>;
  session: (token: string) => Promise<Session | null>;
  leave: (session: Session) => Promise<void>;
}

export function createSignIn({ store, webauthn, clock, ids }: SignInDeps): SignIn {
  /** For the answer to this challenge. `person` is null while nobody knows who signs in. */
  async function expect<T extends { challenge: string }>(
    options: T,
    person: string | null,
  ): Promise<T> {
    await store.keepChallenge({
      id: options.challenge,
      person,
      until: clock.now() + TIME_TO_ANSWER,
    });
    return options;
  }

  /** The challenge that was answered, if it was ours, for this person, and nobody has answered it before. */
  async function answered(clientDataJSON: string, person: string | null): Promise<string | null> {
    const challenge = challengeIn(clientDataJSON);
    const taken = challenge === null ? null : await store.takeChallenge(challenge, clock.now());
    return taken?.person === person ? challenge : null;
  }

  return {
    begin: async () => expect(await webauthn.toEnter(), null),

    async enter(answer, browser) {
      const challenge = await answered(answer.response.clientDataJSON, null);
      const passkey = challenge === null ? null : await store.passkey(answer.id);
      if (challenge === null || !passkey) {
        return null;
      }
      const { person } = passkey;
      const signCount = await webauthn.countIn(answer, { challenge, passkey, person: person.id });
      if (signCount === null) {
        return null;
      }
      const { token, session } = await newSession(browser, { clock, ids });
      await store.enter({ id: passkey.id, signCount, person }, session);
      return token;
    },

    async openLink(token) {
      const link = await openedBy(token, { store, now: clock.now() });
      if (!link) {
        return null;
      }
      const { person } = link;
      const options = await webauthn.toMake(person, await store.passkeysOf(person.id));
      return { name: person.name, options: await expect(options, person.id) };
    },

    async join(token, answer, browser) {
      const link = await openedBy(token, { store, now: clock.now() });
      const challenge = link && (await answered(answer.response.clientDataJSON, link.person.id));
      const made = challenge === null ? null : await webauthn.madeIn(answer, challenge);
      if (!link || !made) {
        return null;
      }
      const { token: opened, session } = await newSession(browser, { clock, ids });
      const passkey = { ...made, name: browser ?? '', createdAt: session.startedAt };
      return (await isUsed(store.join(link, passkey, session))) ? opened : null;
    },

    session: async (token) => store.session(await hashOf(token), clock.now()),
    leave: async ({ id }) => store.leave(id),
  };
}

async function newSession(
  browser: string | null,
  { clock, ids }: Pick<SignInDeps, 'clock' | 'ids'>,
): Promise<{ token: string; session: NewSession }> {
  const token = ids.secret();
  const startedAt = clock.now();
  const times = { startedAt, expiresAt: startedAt + SESSION };
  return { token, session: { id: ids.id(), tokenHash: await hashOf(token), browser, ...times } };
}
