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
  /** What is typed, while it is not a colour yet. It goes when the field gets another colour, such as with a whole look. */
  const [typed, setTyped] = useState<string | null>(null);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setTyped(null);
  }
  const problem = typed === null ? wrong : words.look.badColor;
  useWrong(input, problem);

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
        aria-invalid={problem !== null}
        aria-describedby={problem === null ? undefined : `${id}-wrong`}
        onChange={({ target }) => type(target.value)}
      />
      {problem !== null && (
        <p id={`${id}-wrong`} className="wrong">
          {problem}
        </p>
      )}
    </div>
  );
}

function withHash(text: string): string {
  return text.startsWith('#') ? text : `#${text}`;
}
