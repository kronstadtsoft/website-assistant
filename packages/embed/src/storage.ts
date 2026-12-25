// What the browser keeps for this tab: the keys of the conversations, the draft, the language.
import { type Check, parsed } from './checks.ts';

export interface TabStorage {
  text: (key: string) => string | null;
  /** An empty text is not kept. */
  keepText: (key: string, text: string) => void;
  /** Only the items that pass the check. Another version can have left something else behind. */
  list: <T>(key: string, check: Check<T>) => T[];
  /** An empty list is not kept. */
  keepList: (key: string, items: readonly unknown[]) => void;
}

/** A browser that blocks storage inside an iframe still gets a working chat, until the page is left. */
export function openTabStorage(): TabStorage {
  const memory = new Map<string, string>();

  function text(key: string): string | null {
    try {
      return memory.get(key) ?? sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function keepText(key: string, value: string): void {
    memory.delete(key);
    try {
      if (value === '') {
        sessionStorage.removeItem(key);
      } else {
        sessionStorage.setItem(key, value);
      }
    } catch {
      if (value !== '') {
        memory.set(key, value);
      }
    }
  }

  return {
    text,
    keepText,
    list(key, check) {
      const items = parsed(text(key) ?? '');
      return Array.isArray(items) ? items.filter((item) => check(item)) : [];
    },
    keepList(key, items) {
      keepText(key, items.length > 0 ? JSON.stringify(items) : '');
    },
  };
}
