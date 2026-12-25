import { useQuery } from '@tanstack/react-query';
import { Navigate, useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { sessionQuery } from '../server/session.ts';
import { JoinAtCompany, JoinWithPasskey } from './join.tsx';
import { Opening } from './opening.tsx';

/**
 * Where the link of an invitation leads. What is after the "#" stays in the address until it is used, so that somebody
 * who loads the page again, or copies the link into another browser, can still use it.
 */
export function Welcome(): ReactNode {
  const token = useRouterState({ select: ({ location }) => location.hash });
  const session = useQuery(sessionQuery);
  if (token === '') {
    return <Navigate to="/" replace />;
  }
  if (!session.data) {
    return <Opening query={session} />;
  }
  const { company } = session.data;
  return company ? (
    <JoinAtCompany token={token} company={company} />
  ) : (
    <JoinWithPasskey key={token} token={token} />
  );
}
