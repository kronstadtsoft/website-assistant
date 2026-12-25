import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * For something that opens over the page or in place of it. When it is gone, the focus goes back to what opened it, or
 * to `otherwise` if that is gone too.
 */
export function useFocusBack(otherwise?: RefObject<HTMLElement | null>): void {
  const opener = useRef<Element | null>(null);
  // Before any other effect, because those take the focus.
  useLayoutEffect(() => {
    opener.current = document.activeElement;
  }, []);
  useEffect(() => {
    const from = opener.current;
    const instead = otherwise?.current ?? null;
    return () => {
      const isThere = from instanceof HTMLElement && from.isConnected && from !== document.body;
      takeLostFocus(isThere ? from : instead);
    };
  }, [otherwise]);
}

/**
 * The button that was pressed may be gone, together with its step or its page. Its focus goes to what came in its place,
 * and not to the top of the window.
 */
function takeLostFocus(element: HTMLElement | null): void {
  if (document.activeElement === document.body) {
    element?.focus({ preventScroll: true });
  }
}
