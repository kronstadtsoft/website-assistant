import { useRouterState } from '@tanstack/react-router';
import { type RefObject, useEffect, useRef } from 'react';

/**
 * A screen reader hears of a new page only when the focus goes to it. It stays where it is when something on the page
 * has already taken it, and in the list of sites, where somebody may still be choosing with the arrows.
 */
export function useFocusOnNewPage(page: RefObject<HTMLElement | null>): void {
  const address = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
  const shown = useRef(address);
  useEffect(() => {
    const isNew = shown.current !== undefined && shown.current !== address;
    shown.current = address;
    const focused = document.activeElement;
    const isTaken =
      focused instanceof HTMLSelectElement || page.current?.contains(focused) === true;
    if (isNew && !isTaken) {
      page.current?.focus({ preventScroll: true });
    }
  }, [address, page]);
}
