import type { ReactNode } from 'react';

/** A colour always means the same: green is live, amber waits for somebody, red failed, grey is none of these. */
export type Tone = 'live' | 'wait' | 'bad' | 'none';

export function State({ tone, children }: { tone: Tone; children: ReactNode }): ReactNode {
  return <span className={`state ${tone}`}>{children}</span>;
}
