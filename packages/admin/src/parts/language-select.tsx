import type { Locale } from '@website-assistant/core';
import { LOCALES } from '@website-assistant/core/values';
import type { ReactNode } from 'react';
import { MESSAGES } from '../messages/messages.ts';
import { Select } from './select.tsx';

const OPTIONS = LOCALES.map((locale) => ({ value: locale, name: MESSAGES[locale].language }));

/** Each language by its own name. */
export function LanguageSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Locale;
  onChange: (locale: Locale) => void;
}): ReactNode {
  return <Select label={label} value={value} options={OPTIONS} onChange={onChange} />;
}
