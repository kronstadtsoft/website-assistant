import type { ReactNode } from 'react';

/** Why something was not done, beside the button that asked for it. It is always there, so that a new reason is read out. */
export function Wrong({ children }: { children: string | null }): ReactNode {
  return (
    <p className="wrong" role="alert">
      {children}
    </p>
  );
}
