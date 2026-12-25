import type { ReactNode } from 'react';

/** A link to take along. Whoever cannot use the button for copying can still select it. */
export function LinkField({
  link,
  label,
  describedBy,
}: {
  link: string;
  label: string;
  describedBy: string;
}): ReactNode {
  return (
    <input
      readOnly
      aria-label={label}
      aria-describedby={describedBy}
      value={link}
      onFocus={(event) => event.target.select()}
    />
  );
}
