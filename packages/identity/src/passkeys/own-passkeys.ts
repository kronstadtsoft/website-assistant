// What somebody who is signed in does with their own passkeys.
import {
  type Clock,
  type Ids,
  MINUTE,
  newLink,
  type OwnAct,
  type Passkey,
  type Session,
  type SignInStore,
} from '@website-assistant/core';

/** For so long after signing in somebody can change how they sign in. A screen that was left open is not enough. */
const FRESH_MINUTES = 15;
/** The link for another device is used at once, or by nobody. */
const DEVICE_LINK = 10 * MINUTE;

export interface OwnPasskeys {
  list: (session: Session) => Promise<Passkey[]>;
  /** Whether this session is new enough for the changes below. */
  isFresh: (session: Session) => boolean;
  /** Never the last one. */
  remove: (session: Session, id: string) => Promise<void>;
  /** The token of a link, with which the same person makes a passkey on another device. */
  linkDevice: (session: Session) => Promise<{ token: string; until: number }>;
}

export function createOwnPasskeys({
  store,
  clock,
  ids,
}: {
  store: SignInStore;
  clock: Clock;
  ids: Ids;
}): OwnPasskeys {
  function actOf(session: Session): OwnAct {
    return { id: ids.id(), at: clock.now(), person: session.person, session: session.id };
  }

  return {
    list: async ({ person }) => store.passkeysOf(person.id),
    isFresh: ({ startedAt }) => startedAt > clock.now() - FRESH_MINUTES * MINUTE,
    remove: async (session, id) => store.removePasskey(actOf(session), id),
    async linkDevice(session) {
      const act = actOf(session);
      const { token, link } = await newLink(ids, act.at + DEVICE_LINK);
      await store.linkDevice(act, link);
      return { token, until: link.until };
    },
  };
}
