import { useState } from 'react';

/** What somebody types into a form, and how a field changes it. While it is on its way, the form stays as it was sent. */
export function useDraft<Draft extends object>(
  start: () => Draft,
  isSending: boolean,
): [draft: Draft, change: (part: Partial<Draft>) => void] {
  const [draft, setDraft] = useState(start);
  function change(part: Partial<Draft>): void {
    if (!isSending) {
      setDraft({ ...draft, ...part });
    }
  }
  return [draft, change];
}
