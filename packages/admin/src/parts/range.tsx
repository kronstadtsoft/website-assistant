import { type ReactNode, useId } from 'react';

/** A size that somebody can see change while they move it. */
export function Range({
  label,
  value,
  limits: { min, max },
  onChange,
}: {
  label: string;
  /** In pixels. */
  value: number;
  limits: { min: number; max: number };
  onChange: (value: number) => void;
}): ReactNode {
  const id = useId();
  return (
    <div className="field range">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{`${value} px`}</output>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={({ target }) => onChange(target.valueAsNumber)}
      />
    </div>
  );
}
