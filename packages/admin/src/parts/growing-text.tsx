import { type ReactNode, useId } from 'react';
import { useFitted } from './use-fitted.ts';
import { useWrong } from './use-wrong.ts';

/** A field as tall as its text, so that the whole text is on the page. */
export function GrowingText({
  label,
  value,
  help = null,
  wrong = null,
  optional = false,
  rows = 8,
  onChange,
}: {
  label: string;
  value: string;
  /** What to write, when the name alone does not say it. */
  help?: string | null;
  /** What is wrong with it. */
  wrong?: string | null;
  optional?: boolean;
  /** How tall it is while it is nearly empty. */
  rows?: number;
  onChange: (value: string) => void;
}): ReactNode {
  const id = useId();
  const { box, name } = useFitted(value);
  const described = [
    ...(help === null ? [] : [`${id}-help`]),
    ...(wrong === null ? [] : [`${id}-wrong`]),
  ];
  useWrong(box, wrong);
  return (
    <div className="field">
      <label ref={name} htmlFor={id}>
        {label}
      </label>
      <textarea
        ref={box}
        id={id}
        rows={rows}
        value={value}
        required={!optional}
        aria-invalid={wrong !== null}
        aria-describedby={described.length > 0 ? described.join(' ') : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {help !== null && (
        <p id={`${id}-help`} className="soft">
          {help}
        </p>
      )}
      {wrong !== null && (
        <p id={`${id}-wrong`} className="wrong">
          {wrong}
        </p>
      )}
    </div>
  );
}
