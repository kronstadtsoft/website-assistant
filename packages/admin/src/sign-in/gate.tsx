import { type UseQueryResult, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PanelSession } from '@website-assistant/api';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { words } from '../messages/messages.ts';
import { AwayContext } from '../parts/away.ts';
import { Waiting } from '../parts/loaded.tsx';
import { isSignedOut } from '../server/refusal.ts';
import { isMe, MeContext, sessionQuery } from '../server/session.ts';
import { Again } from './again.tsx';
import { Door } from './door.tsx';
import { Outside } from './outside.tsx';
import { AT_THE_DOOR, type Now, type Place, placeAfter } from './place.ts';

/**
 * Shows the panel only to somebody who is signed in. When their session ends while they work, the panel is hidden but
 * keeps what they typed, and the same person finds it again. Nothing in it is there for anybody else.
 */
export function Gate({ children }: { children: ReactNode }): ReactNode {
  const session = useQuery(sessionQuery);
  const now = nowIn(session);
  const [before, setBefore] = useState(() => placeAfter(AT_THE_DOOR, now));
  const standing = placeAfter(before, now);
  if (standing !== before) {
    setBefore(standing);
  }
  const { place, me } = standing;
  useStartAgain(place);
  useAskAgain(place);
  useForgetWhatIsClosed(me?.rights.join(' '));

  if (place === 'somebody else') {
    return null;
  }
  if (place !== 'door') {
    const isAway = place === 'away';
    return (
      <MeContext value={me}>
        <AwayContext value={isAway}>
          <div className={isAway ? 'panel away' : 'panel'}>{children}</div>
        </AwayContext>
        {isAway && <Again company={me.company} session={session} />}
      </MeContext>
    );
  }
  if (!session.data) {
    return (
      <Door title={words.signIn.title}>
        <Waiting query={session} />
      </Door>
    );
  }
  return <Outside company={session.data.company} />;
}

function nowIn({ data, error }: UseQueryResult<PanelSession>): Now {
  if (isSignedOut(error)) {
    return { person: null, company: null };
  }
  if (error !== null || data === undefined) {
    return 'silent';
  }
  return isMe(data) ? data : { person: null, company: data.company };
}

/** By then the page is empty. So nothing asks whether to stay, and the memory of the page goes too. */
function useStartAgain(place: Place): void {
  useEffect(() => {
    if (place === 'somebody else') {
      location.reload();
    }
  }, [place]);
}

/** After their return, what was refused in the meantime is asked for again. */
function useAskAgain(place: Place): void {
  const client = useQueryClient();
  const before = useRef(place);
  useEffect(() => {
    if (before.current === 'away' && place === 'in') {
      void client.invalidateQueries({ predicate: ({ state }) => isSignedOut(state.error) });
    }
    before.current = place;
  }, [place, client]);
}

/** Somebody who may see less than before finds nothing of the rest in the memory of this page. */
function useForgetWhatIsClosed(rights: string | undefined): void {
  const client = useQueryClient();
  const before = useRef(rights);
  useEffect(() => {
    if (before.current !== undefined && before.current !== rights) {
      client.removeQueries({ type: 'inactive' });
    }
    before.current = rights;
  }, [rights, client]);
}
