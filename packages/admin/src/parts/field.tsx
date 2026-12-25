import { type InputHTMLAttributes, type ReactNode, useEffect, useId, useRef } from 'react';
import { useWrong } from './use-wrong.ts';

type Native = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'autoComplete' | 'max' | 'maxLength' | 'min' | 'placeholder' | 'step' | 'type'
>;

/** One line of text with its name. It must be filled in before the form is sent, unless it is `optional`. */
export function Field({
  label,
  value,
  onChange,
  wrong = null,
  optional = false,
  startsHere = false,
  type = 'text',
  ...native
}: Native & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** What is wrong with the value. */
  wrong?: string | null;
  optional?: boolean;
  /** The step begins with this field, so it gets the focus. */
  startsHere?: boolean;
}): ReactNode {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  useWrong(input, wrong);
  useEffect(() => {
    if (startsHere) {
      // A page that is already there needs the focus now. A dialog opens only after this, and looks for the attribute.
      input.current?.focus();
      input.current?.setAttribute('autofocus', '');
    }
  }, [startsHere]);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        ref={input}
        id={id}
        type={type}
        autoComplete={native.autoComplete}
        placeholder={native.placeholder}
        maxLength={native.maxLength}
        min={native.min}
        max={native.max}
        step={native.step}
        value={value}
        required={!optional}
        aria-invalid={wrong !== null}
        aria-describedby={wrong === null ? undefined : `${id}-wrong`}
        onChange={(event) => onChange(event.target.value)}
      />
      {wrong !== null && (
        <p id={`${id}-wrong`} className="wrong">
          {wrong}
        </p>
      )}
    </div>
  );
}
