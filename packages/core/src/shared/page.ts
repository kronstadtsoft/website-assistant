/** The place after an entry, in a list that begins with the newest one. */
export interface Cursor {
  at: number;
  id: string;
}

export interface Page<T> {
  entries: T[];
  /** Where the next page begins. Null on the last one. */
  next: Cursor | null;
}
