import { isSame, type Me } from '../server/session.ts';

/** Where somebody stands: at the door, in the panel, or in the panel after their session ended. */
export type Place = 'door' | 'in' | 'away' | 'somebody else';

/** `me` is who this page was opened for. There is nobody only at the door. */
export type Standing = { place: 'door'; me: null } | { place: Exclude<Place, 'door'>; me: Me };

export const AT_THE_DOOR: Standing = { place: 'door', me: null };

/**
 * What the server says about whoever is at this browser now. `silent` when it says nothing, because the network or the
 * server failed: then everybody stays where they were. So a lost connection never opens a panel that was closed.
 */
export type Now = Me | { person: null; company: Me['company'] } | 'silent';

/** The same object as before when nothing has changed. Nothing leads back from somebody else: the page starts again. */
export function placeAfter(before: Standing, now: Now): Standing {
  if (now === 'silent' || before.place === 'somebody else') {
    return before;
  }
  const { me } = before;
  if (me === null) {
    return now.person === null ? before : { place: 'in', me: now };
  }
  if (!isSame(me, now)) {
    return { place: 'somebody else', me };
  }
  if (now.person === null) {
    return before.place === 'away' ? before : { place: 'away', me };
  }
  return before.place === 'in' && me === now ? before : { place: 'in', me: now };
}
