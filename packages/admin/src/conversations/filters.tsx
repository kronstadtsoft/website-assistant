import { useNavigate } from '@tanstack/react-router';
import { LOCALES } from '@website-assistant/core/values';
import { type ReactNode, useEffect, useId } from 'react';
import { words } from '../messages/messages.ts';
import { FilterSelect } from '../parts/filter-select.tsx';
import { Search } from '../parts/search.tsx';
import { type AddressField, useAddressField } from '../parts/use-address-field.ts';
import { type Filter, isDayOrNone, RESULTS } from './filter.ts';

/** Changes the address, and the address decides what the list shows. */
export function Filters({
  filter,
  onSettled,
}: {
  filter: Filter;
  /** Hears whether the address has everything that the fields say. Always the same function. */
  onSettled: (isSettled: boolean) => void;
}): ReactNode {
  const { result, locale, text, from, until } = filter;
  const go = useNavigate({ from: '/sites/$site/conversations' });
  function look(change: Filter, replace = false): void {
    void go({ to: '.', search: (now: Filter) => ({ ...now, ...change }), replace });
  }
  const search = useAddressField({
    value: text ?? '',
    onChange: (wanted) => look({ text: wanted || undefined }, true),
  });
  const first = useAddressField({
    value: from ?? '',
    onChange: (day) => look({ from: day || undefined }, true),
    isWhole: isDayOrNone,
  });
  const last = useAddressField({
    value: until ?? '',
    onChange: (day) => look({ until: day || undefined }, true),
    isWhole: isDayOrNone,
  });
  const isSettled = !search.isWaiting && !first.isWaiting && !last.isWaiting;
  useEffect(() => onSettled(isSettled), [isSettled, onSettled]);
  return (
    <div className="row filters">
      <Search label={words.conversations.search} field={search} />
      <FilterSelect
        label={words.conversations.outcome}
        all={words.conversations.all}
        options={RESULTS.map((value) => ({ value, name: nameOf(value) }))}
        value={result}
        onChange={(chosen) => look({ result: chosen })}
      />
      <FilterSelect
        label={words.conversations.language}
        all={words.conversations.anyLanguage}
        options={LOCALES.map((value) => ({ value, name: words.conversations.languages[value] }))}
        value={locale}
        onChange={(chosen) => look({ locale: chosen })}
      />
      <div className="days">
        <Day label={words.conversations.from} field={first} />
        <Day label={words.conversations.until} field={last} />
      </div>
    </div>
  );
}

function nameOf(result: (typeof RESULTS)[number]): string {
  return result === 'stopped' ? words.conversations.stopped : words.conversations.outcomes[result];
}

function Day({
  label,
  field: { ref, defaultValue, onType },
}: {
  label: string;
  field: AddressField;
}): ReactNode {
  const id = useId();
  return (
    <span className="day">
      <label htmlFor={id}>{label}</label>
      <input
        ref={ref}
        id={id}
        type="date"
        defaultValue={defaultValue}
        onChange={onType}
        onBlur={onType}
      />
    </span>
  );
}
