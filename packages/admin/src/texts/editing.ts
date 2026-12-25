// A text while somebody writes it. Colleagues may save newer versions at the same time.
import type { Draft, Revision } from '@website-assistant/core';
import { draftOf, EMPTY, isSame } from './draft-values.ts';

export interface Editing {
  /** What is on the screen. */
  draft: Draft;
  /** The newest version that this person knows, as it was saved. */
  known: { number: number; draft: Draft };
  /**
   * The number of a newer version, by a colleague, that is not the same as what is on the screen.
   * Nothing can be saved until this person has decided what to do about it.
   */
  clash: number | null;
}

export type Step =
  | { kind: 'typed'; change: Partial<Draft> }
  /** `sent` is the text as it was when the button was pressed. Typing goes on meanwhile. */
  | { kind: 'saved'; number: number; sent: Draft }
  /** The server has a version that this person does not know yet. */
  | { kind: 'arrived'; revision: Revision }
  /** They chose an earlier version, or the one of a colleague. */
  | { kind: 'took'; revision: Revision };

export function startOf(newest?: Revision): Editing {
  const draft = newest ? draftOf(newest) : EMPTY;
  return { draft, known: { number: newest?.number ?? 0, draft }, clash: null };
}

export function hasChanges({ draft, known }: Editing): boolean {
  return !isSame(draft, known.draft);
}

/** Whoever has nothing to lose gets the newer version. Whoever has typed must decide. */
export function givesWayTo(editing: Editing, revision: Revision): boolean {
  const hasNothingToLose = !hasChanges(editing) && editing.clash === null;
  return hasNothingToLose || isSame(editing.draft, revision);
}

export function after(editing: Editing, step: Step): Editing {
  switch (step.kind) {
    case 'typed': {
      return { ...editing, draft: { ...editing.draft, ...step.change } };
    }
    case 'saved': {
      return { ...editing, known: { number: step.number, draft: step.sent }, clash: null };
    }
    case 'arrived': {
      return afterArrival(editing, step.revision);
    }
    case 'took': {
      return step.revision.number === editing.clash
        ? startOf(step.revision)
        : { ...editing, draft: draftOf(step.revision) };
    }
  }
}

function afterArrival(editing: Editing, revision: Revision): Editing {
  const { number } = revision;
  if (number <= editing.known.number) {
    return editing;
  }
  if (givesWayTo(editing, revision)) {
    return startOf(revision);
  }
  return editing.clash === number ? editing : { ...editing, clash: number };
}
