// Who uses the panel, and what they may do in it.

import { queryOptions } from '@tanstack/react-query';
import type { PanelSession } from '@website-assistant/api';
import type { Person, Right } from '@website-assistant/core';
import { parseResponse } from 'hono/client';
import { createContext, useContext } from 'react';
import { staff, workFor } from './server.ts';

/** The company that signs its people in before they reach the panel, and who this person is there. */
export type Company = NonNullable<PanelSession['company']>;

/** Somebody else can end it, sign in from another tab, or change what this person may do. So it is asked for again. */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async (): Promise<PanelSession> => {
    const session = await parseResponse(staff.session.$get());
    if (session.person) {
      workFor(session.person.id);
    }
    return session;
  },
  staleTime: Infinity,
  refetchOnWindowFocus: 'always',
});

/** Whoever is signed in. */
export interface Me extends PanelSession {
  person: Person;
}

export function isMe(session: PanelSession): session is Me {
  return session.person !== null;
}

/** Whoever has no session here may still be known to their company, by their address. */
export function isSame(me: Me, now: Pick<PanelSession, 'person' | 'company'>): boolean {
  if (now.person !== null) {
    return now.person.id === me.person.id;
  }
  return now.company === null || now.company.email === me.company?.email;
}

export const MeContext = createContext<Me | null>(null);

export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) {
    throw new Error('only behind the sign-in');
  }
  return me;
}

/** The panel hides what somebody may not do. The server refuses it anyway. */
export function useMay(right: Right): boolean {
  return useMe().rights.includes(right);
}
