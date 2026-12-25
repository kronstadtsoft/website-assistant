import { useEffect } from 'react';

/** The name of the browser tab, and what a screen reader says first on a page. */
export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
