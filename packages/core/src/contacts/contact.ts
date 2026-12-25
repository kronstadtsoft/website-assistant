// What a visitor acts on at once: they call it, write to it, open it or pay to it. Of a visitor, it says who they are.
import type { Piece } from './pieces.ts';

export type Personal = 'email' | 'iban' | 'card' | 'cnp' | 'phone';

export interface Contact<Kind = Personal | 'link'> extends Piece {
  kind: Kind;
  /** In one form: a number as it is dialled, a link as where a browser goes, and all others in small letters. */
  value: string;
  /** Only two sentences without a space between them look the same, as in "Costă 40 lei.Se plătește la recepție". */
  isUnsure?: boolean;
}
