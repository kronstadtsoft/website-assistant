import type { ReactNode } from 'react';
import { Wrong } from './wrong.tsx';

/** The fields of one step, with its buttons last. Enter sends it. */
export function Form({
  onSend,
  isBusy,
  wrong = null,
  children,
}: {
  onSend: () => void;
  /** It was sent, and Enter does not send it again. */
  isBusy: boolean;
  /** Why it was not accepted. */
  wrong?: string | null;
  children: ReactNode;
}): ReactNode {
  return (
    <form
      className="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isBusy) {
          onSend();
        }
      }}
    >
      {children}
      <Wrong>{wrong}</Wrong>
    </form>
  );
}
