import { Navigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';

/** An address that does not exist, or one that this person may not see. Nothing on it can be saved any more. */
export function NotFound(): ReactNode {
  return <Navigate to="/" replace ignoreBlocker />;
}
