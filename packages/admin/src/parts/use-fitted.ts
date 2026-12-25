import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

const GROWS_ALONE = CSS.supports('field-sizing', 'content');
const BORDERS = 2;

/** Keeps a field as tall as its text, in the browsers that do not do it alone. */
export function useFitted(value: string): {
  box: RefObject<HTMLTextAreaElement | null>;
  /** The name of the field. It is as wide as the field, and does not grow with the text. */
  name: RefObject<HTMLLabelElement | null>;
} {
  const box = useRef<HTMLTextAreaElement>(null);
  const name = useRef<HTMLLabelElement>(null);
  const measured = useRef<string>(null);
  useLayoutEffect(() => {
    if (box.current && !GROWS_ALONE && measured.current !== value) {
      measured.current = value;
      fitToText(box.current);
    }
  }, [value]);
  useEffect(() => {
    if (GROWS_ALONE || !name.current) {
      return;
    }
    // A narrower field has more lines, and one in a dialog that is not open yet cannot be measured.
    const observer = new ResizeObserver(() => {
      if (box.current) {
        fitToText(box.current);
      }
    });
    observer.observe(name.current);
    return () => observer.disconnect();
  }, []);
  return { box, name };
}

/** What of a field is needed here. */
interface Box {
  readonly offsetHeight: number;
  readonly scrollHeight: number;
  style: { height: string; marginBottom: string };
}

/**
 * Makes a field as tall as its text. It is short while it is measured, and whatever scrolls around it, the page or a
 * dialog, would then move up. So the room that it had stays under it for that moment.
 */
export function fitToText(box: Box): void {
  box.style.marginBottom = `${box.offsetHeight}px`;
  box.style.height = 'auto';
  box.style.height = `${box.scrollHeight + BORDERS}px`;
  box.style.marginBottom = '';
}
