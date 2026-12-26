import { type ReactNode, useId, useRef, useState } from 'react';
import { words } from '../messages/messages.ts';
import { useWrong } from './use-wrong.ts';

const HEX = /^#[0-9a-f]{6}$/u;

/** A colour that can be chosen with the eye, or pasted from the papers of a brand. */
export function ColorField({
  label,
  value,
  wrong = null,
  onChange,
}: {
  label: string;
  /** Such as #1f3b57. */
  value: string;
  wrong?: string | null;
  onChange: (value: string) => void;
}): ReactNode {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  /** What is typed, while it is not a colour yet. Whoever leaves it like that has the colour of before again. */
  const [typed, setTyped] = useState<string | null>(null);
  useWrong(input, typed === null ? wrong : words.look.badColor);

  function type(text: string): void {
    const color = withHash(text.trim().toLowerCase());
    if (HEX.test(color)) {
      setTyped(null);
      onChange(color);
    } else {
      setTyped(text);
    }
  }

  return (
    <div className="field color">
      <label htmlFor={id}>{label}</label>
      <input
        type="color"
        aria-label={`${words.look.pick}: ${label}`}
        value={value}
        onChange={({ target }) => type(target.value)}
      />
      <input
        ref={input}
        id={id}
        autoComplete="off"
        spellCheck={false}
        value={typed ?? value}
        aria-invalid={wrong !== null || typed !== null}
        aria-describedby={wrong === null ? undefined : `${id}-wrong`}
        onChange={({ target }) => type(target.value)}
        onBlur={() => setTyped(null)}
      />
      {wrong !== null && (
        <p id={`${id}-wrong`} className="wrong">
          {wrong}
        </p>
      )}
    </div>
  );
}

function withHash(text: string): string {
  return text.startsWith('#') ? text : `#${text}`;
}
