// What changed between two texts, word by word.
const WORDS = /\s+|\S+/gu;
const LINES = /[^\n]*\n|[^\n]+$/gu;
/** Each comparison takes a place in the memory. Above this many, larger pieces are compared. */
const TOO_MANY = 4_000_000;

interface Part {
  kind: 'same' | 'added' | 'removed';
  text: string;
}
export interface Piece extends Part {
  /** How many characters of the other pieces come before it. No two pieces have the same. */
  at: number;
}

export function diff(before: string, after: string): Piece[] {
  return joined(compared(before, after, [WORDS, LINES]));
}

/** Word by word if there are not too many of them, else line by line, else as a whole. */
function compared(before: string, after: string, [unit, ...larger]: RegExp[]): Part[] {
  if (!unit) {
    return [
      { kind: 'removed', text: before },
      { kind: 'added', text: after },
    ];
  }
  const old = before.match(unit) ?? [];
  const now = after.match(unit) ?? [];
  const start = sameAtStart(old, now);
  const end = sameAtEnd(old.slice(start), now.slice(start));
  const removed = old.slice(start, old.length - end);
  const added = now.slice(start, now.length - end);
  return [
    { kind: 'same', text: old.slice(0, start).join('') },
    ...(removed.length * added.length > TOO_MANY
      ? compared(removed.join(''), added.join(''), larger)
      : changes(removed, added)),
    { kind: 'same', text: old.slice(old.length - end).join('') },
  ];
}

function sameAtStart(old: string[], now: string[]): number {
  const first = old.findIndex((text, index) => text !== now[index]);
  return first === -1 ? old.length : first;
}
function sameAtEnd(old: string[], now: string[]): number {
  return sameAtStart(old.toReversed(), now.toReversed());
}

/** Keeps the longest run of words that both have, in order. The rest was removed or added. */
function changes(old: string[], now: string[]): Part[] {
  const kept = lengthsKept(old, now);
  const pieces: Part[] = [];
  let from = 0;
  let to = 0;
  while (from < old.length || to < now.length) {
    const was = old[from];
    const is = now[to];
    if (was !== undefined && was === is) {
      pieces.push({ kind: 'same', text: was });
      from += 1;
      to += 1;
    } else if (
      was !== undefined &&
      (is === undefined || kept(from + 1, to) >= kept(from, to + 1))
    ) {
      pieces.push({ kind: 'removed', text: was });
      from += 1;
    } else {
      pieces.push({ kind: 'added', text: is ?? '' });
      to += 1;
    }
  }
  return pieces;
}

/** How many words both have in common, in order, from these two places to the end. */
function lengthsKept(old: string[], now: string[]): (from: number, to: number) => number {
  const width = now.length + 1;
  const lengths = new Uint32Array((old.length + 1) * width);
  const at = (from: number, to: number): number => lengths[from * width + to] ?? 0;
  for (let from = old.length - 1; from >= 0; from--) {
    for (let to = now.length - 1; to >= 0; to--) {
      lengths[from * width + to] =
        old[from] === now[to]
          ? at(from + 1, to + 1) + 1
          : Math.max(at(from + 1, to), at(from, to + 1));
    }
  }
  return at;
}

/** Neighbours of the same kind become one piece, and an empty one is none. */
function joined(parts: Part[]): Piece[] {
  const all: Piece[] = [];
  let at = 0;
  for (const { kind, text } of parts.filter((part) => part.text !== '')) {
    const last = all.at(-1);
    if (last?.kind === kind) {
      last.text += text;
    } else {
      all.push({ kind, text, at });
    }
    at += text.length;
  }
  return all;
}
