import type { ReactNode } from 'react';

/** Narrows a list down. Without a choice, it shows all. */
export function FilterSelect<Value extends string>({
  label,
  all,
  options,
  value,
  onChange,
}: {
  label: string;
  /** What it says while nothing is chosen. */
  all: string;
  options: { value: Value; name: string }[];
  value: Value | undefined;
  onChange: (value: Value | undefined) => void;
}): ReactNode {
  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => {
        onChange(options.find((option) => option.value === event.target.value)?.value);
      }}
    >
      <option value="">{all}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.name}
        </option>
      ))}
    </select>
  );
}
