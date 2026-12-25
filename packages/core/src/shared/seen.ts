/** What somebody changes, as they have seen it. Their change counts only if nobody else was faster. */
export interface Seen {
  id: string;
  /** The number that goes up with every change of this kind. */
  expected: number;
}
