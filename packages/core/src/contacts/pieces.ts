// Places in a text, such as those of the phone numbers.

export interface Piece {
  start: number;
  /** Behind its last letter. */
  end: number;
}

/** In the place of what was found, so that nothing is found in it again and all others keep their places. */
const TAKEN = '\uFFFC';

export function without(text: string, pieces: Piece[]): string {
  return replacePieces(text, pieces, ({ start, end }) => TAKEN.repeat(end - start));
}

/** `replace` also gets how the piece stands in the text. */
export function replacePieces<Found extends Piece>(
  text: string,
  pieces: Found[],
  replace: (piece: Found, written: string) => string,
): string {
  let replaced = '';
  let from = 0;
  for (const piece of pieces.toSorted((one, other) => one.start - other.start)) {
    replaced += text.slice(from, piece.start) + replace(piece, text.slice(piece.start, piece.end));
    from = piece.end;
  }
  return replaced + text.slice(from);
}

/** Of those with places in common, the first one, and the longest. */
export function eachOnce<Found extends Piece>(found: Found[]): Found[] {
  const kept: Found[] = [];
  const inOrder = found.toSorted((one, other) => one.start - other.start || other.end - one.end);
  for (const one of inOrder) {
    if (one.start >= (kept.at(-1)?.end ?? 0)) {
      kept.push(one);
    }
  }
  return kept;
}
