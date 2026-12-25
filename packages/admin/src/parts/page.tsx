import type { ReactNode } from 'react';
import { useTitle } from './use-title.ts';

/** A page of the panel: its name, what can be done with the whole of it, and the rest. */
export function Page({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}): ReactNode {
  useTitle(title);
  return (
    <>
      <header className="top">
        <h1>{title}</h1>
        {actions !== undefined && <div className="row">{actions}</div>}
      </header>
      {children}
    </>
  );
}
