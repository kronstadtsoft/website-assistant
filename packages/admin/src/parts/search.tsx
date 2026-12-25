import { MAX_SEARCH } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import type { AddressField } from './use-address-field.ts';

/** Searches after a short pause in the typing. */
export function Search({
  label,
  field: { ref, defaultValue, onType },
}: {
  label: string;
  field: AddressField;
}): ReactNode {
  return (
    <input
      ref={ref}
      type="search"
      aria-label={label}
      placeholder={label}
      maxLength={MAX_SEARCH}
      defaultValue={defaultValue}
      onChange={onType}
    />
  );
}
