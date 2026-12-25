import { type ReactNode, useId } from 'react';

export interface Option<T extends string> {
  value: T;
  name: string;
  explained?: string;
}

/** One of a few. Those that need it have a sentence that says what they mean. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}): ReactNode {
  const group = useId();
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={group}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <strong>{option.name}</strong>
          {option.explained !== undefined && <span className="soft">{option.explained}</span>}
        </label>
      ))}
    </fieldset>
  );
}
