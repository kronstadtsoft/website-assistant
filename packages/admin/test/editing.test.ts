import type { Draft, Revision } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import { EMPTY } from '../src/texts/draft-values.ts';
import { after, type Editing, givesWayTo, hasChanges, startOf } from '../src/texts/editing.ts';

function draft(body: string): Draft {
  return { ...EMPTY, title: 'Program', body };
}
function revision(number: number, body: string): Revision {
  return { ...draft(body), number, author: 'ana', createdAt: number };
}
function typed(editing: Editing, body: string): Editing {
  return after(editing, { kind: 'typed', change: { body } });
}

const FIRST = startOf(revision(1, 'first'));

describe('a text while somebody writes it', () => {
  it('starts empty when it is new', () => {
    const fresh = startOf();
    expect(fresh).toMatchObject({ draft: { title: '', body: '' }, known: { number: 0 } });
    expect(hasChanges(fresh)).toBe(false);
  });

  it('has changes until they are saved, or taken back', () => {
    const changed = typed(FIRST, 'mine');
    expect(hasChanges(changed)).toBe(true);
    expect(hasChanges(typed(changed, 'first'))).toBe(false);
    const saved = after(changed, { kind: 'saved', number: 2, sent: draft('mine') });
    expect(hasChanges(saved)).toBe(false);
    expect(saved.known.number).toBe(2);
  });

  it('keeps what was typed while the text was being saved', () => {
    const more = typed(FIRST, 'mine and more');
    const saved = after(more, { kind: 'saved', number: 2, sent: draft('mine') });
    expect(saved.draft.body).toBe('mine and more');
    expect(hasChanges(saved)).toBe(true);
  });

  it('an earlier version comes back as a change, not as a saved text', () => {
    const now = startOf(revision(2, 'second'));
    const took = after(now, { kind: 'took', revision: revision(1, 'first') });
    expect(took).toMatchObject({ draft: { body: 'first' }, known: { number: 2 } });
    expect(hasChanges(took)).toBe(true);
  });
});

describe('a version of a colleague', () => {
  const theirs = revision(2, 'theirs');

  it('takes the place of a text that nobody touched', () => {
    expect(givesWayTo(FIRST, theirs)).toBe(true);
    expect(after(FIRST, { kind: 'arrived', revision: theirs })).toStrictEqual(startOf(theirs));
  });

  it('never replaces what somebody typed, and asks them instead', () => {
    const mine = typed(FIRST, 'mine');
    expect(givesWayTo(mine, theirs)).toBe(false);
    const asked = after(mine, { kind: 'arrived', revision: theirs });
    expect(asked).toStrictEqual({ ...mine, clash: 2 });
    expect(after(asked, { kind: 'arrived', revision: theirs })).toBe(asked);
  });

  it('is no conflict when it says the same, also after one', () => {
    const same = typed(FIRST, 'theirs');
    expect(after(same, { kind: 'arrived', revision: theirs })).toStrictEqual(startOf(theirs));
    const asked = after(typed(FIRST, 'mine'), { kind: 'arrived', revision: theirs });
    const third = revision(3, 'mine');
    expect(after(asked, { kind: 'arrived', revision: third })).toStrictEqual(startOf(third));
  });

  it('that comes after another one is the one to decide about', () => {
    const asked = after(typed(FIRST, 'mine'), { kind: 'arrived', revision: theirs });
    const more = after(asked, { kind: 'arrived', revision: revision(3, 'theirs too') });
    expect(more.clash).toBe(3);
    expect(hasChanges(more)).toBe(true);
  });

  it('is still to decide about when somebody takes an even earlier one', () => {
    const asked = after(typed(FIRST, 'mine'), { kind: 'arrived', revision: theirs });
    const took = after(asked, { kind: 'took', revision: revision(1, 'first') });
    expect(took).toMatchObject({ draft: { body: 'first' }, clash: 2 });
  });

  it('that is already known changes nothing', () => {
    const mine = typed(startOf(theirs), 'mine');
    expect(after(mine, { kind: 'arrived', revision: theirs })).toBe(mine);
    expect(after(mine, { kind: 'arrived', revision: revision(1, 'first') })).toBe(mine);
  });

  it('is decided about when somebody saves over it, knowingly', () => {
    const asked = after(typed(FIRST, 'mine'), { kind: 'arrived', revision: theirs });
    const saved = after(asked, { kind: 'saved', number: 3, sent: draft('mine') });
    expect(saved).toStrictEqual(startOf(revision(3, 'mine')));
  });

  it('can be taken in place of what was typed', () => {
    const mine = after(typed(FIRST, 'mine'), { kind: 'arrived', revision: theirs });
    expect(mine).toMatchObject({ draft: { body: 'mine' }, clash: 2 });
    expect(after(mine, { kind: 'took', revision: theirs })).toStrictEqual(startOf(theirs));
  });
});
