import { type RefObject, useEffect, useRef, useState } from 'react';
import { DATE_FIELDS, type DateField, dateOf, inputOf } from './draft-values.ts';

/** What was typed in place of a date, when it is complete but no such moment exists. */
type Never = Partial<Record<DateField, string>>;

/**
 * A date that is only half typed looks empty to the page, and one that never comes has no place in a text. Without this
 * check, such a text would go live with no date at all.
 */
export interface HalfDate {
  /** Around the date fields. */
  box: RefObject<HTMLDivElement | null>;
  /** The field that is not a date yet. */
  field: DateField | null;
  check: () => void;
  /** What somebody typed, as a date. Null when it is none. */
  type: (field: DateField, input: string) => number | null;
  /** What the field shows: this date, or what was typed in place of one. */
  shown: (field: DateField, at: number | null) => string;
  /** Goes to the half typed date and says so. False when there is none. */
  stopsHere: () => boolean;
  /** Before other dates take the place of these. */
  clear: () => void;
}

/** `showFields` is called when somebody must see the fields: what is hidden cannot have the focus. */
export function useHalfDate(showFields: () => void): HalfDate {
  const box = useRef<HTMLDivElement>(null);
  const [field, setField] = useState<DateField | null>(null);
  const [never, setNever] = useState<Never>({});
  /** Where somebody was sent. A new object each time, so that they can be sent to the same field again. */
  const [sentTo, setSentTo] = useState<{ field: DateField } | null>(null);
  useEffect(() => {
    if (sentTo) {
      box.current?.querySelector<HTMLInputElement>(`[name="${sentTo.field}"]`)?.focus();
    }
  }, [sentTo]);

  function halfTyped(): HTMLInputElement[] {
    const inputs = box.current?.querySelectorAll('input') ?? [];
    return [...inputs].filter(({ validity }) => validity.badInput);
  }
  function find(wrong: Never): DateField | null {
    const half = new Set(halfTyped().map(({ name }) => name));
    return DATE_FIELDS.find((name) => half.has(name) || wrong[name] !== undefined) ?? null;
  }
  return {
    box,
    field,
    check: () => setField(find(never)),
    type(name, input) {
      const at = dateOf(input);
      const wrong = { ...never, [name]: at === null && input !== '' ? input : undefined };
      setNever(wrong);
      if (field !== null) {
        setField(find(wrong));
      }
      return at;
    },
    shown: (name, at) => never[name] ?? inputOf(at),
    stopsHere() {
      const half = find(never);
      setField(half);
      if (half !== null) {
        showFields();
        setSentTo({ field: half });
      }
      return half !== null;
    },
    clear() {
      for (const input of halfTyped()) {
        input.value = '';
      }
      setNever({});
      setField(null);
    },
  };
}
