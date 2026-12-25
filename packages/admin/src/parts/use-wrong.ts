import { type RefObject, useEffect } from 'react';

/** Tells the browser too that a field is wrong. It then does not send the form, and leads there. */
export function useWrong(
  field: RefObject<HTMLInputElement | HTMLTextAreaElement | null>,
  wrong: string | null,
): void {
  useEffect(() => {
    field.current?.setCustomValidity(wrong ?? '');
  }, [field, wrong]);
}
