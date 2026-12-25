import type { Right } from '@website-assistant/core';
import type { ReactNode } from 'react';
import { useMay } from '../server/session.ts';
import { NotFound } from './not-found.tsx';

/** A page for whoever has this right. Everybody else is led to the start, also when they lose it while they look. */
export function Only({ right, children }: { right: Right; children: ReactNode }): ReactNode {
  return useMay(right) ? children : <NotFound />;
}
