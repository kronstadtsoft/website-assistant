import { type RefObject, useEffect, useRef, useState } from 'react';

const PAUSE = 300;

/** What an input says about itself. */
interface Typed {
  value: string;
  validity: Pick<ValidityState, 'badInput'>;
}

export interface AddressField {
  ref: RefObject<HTMLInputElement | null>;
  defaultValue: string;
  /** When something was typed. For a date also when somebody leaves it, because half of one is no change to the page. */
  onType: (event: { target: Typed }) => void;
  /** It says something else on the screen than in the address, or nothing whole yet. */
  isWaiting: boolean;
}

/**
 * For a field whose value is in the address. The address changes only after a short pause in the typing, so the field
 * does not follow it, except when the address changes by itself: back, forward, or a link.
 */
export function useAddressField({
  value,
  onChange,
  isWhole = () => true,
}: {
  value: string;
  onChange: (value: string) => void;
  /** What is typed so far may not be anything yet. The address then stays as it is. */
  isWhole?: (typed: string) => boolean;
}): AddressField {
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sent = useRef(value);
  /** Null while it is not whole. */
  const [typed, setTyped] = useState<string | null>(value);
  useEffect(() => {
    if (input.current && value !== sent.current) {
      clearTimeout(timer.current);
      sent.current = value;
      input.current.value = value;
      setTyped(value);
    }
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    ref: input,
    defaultValue: value,
    isWaiting: typed !== value,
    onType({ target }) {
      const next = wholeIn(target, isWhole);
      setTyped(next);
      clearTimeout(timer.current);
      if (next !== null && next !== sent.current) {
        timer.current = setTimeout(() => {
          sent.current = next;
          onChange(next);
        }, PAUSE);
      }
    },
  };
}

/** What was typed, or null when that is not whole. The browser gives nothing for half a date, as for an empty field. */
export function wholeIn(
  { value, validity }: Typed,
  isWhole: (typed: string) => boolean,
): string | null {
  return !validity.badInput && isWhole(value) ? value : null;
}
