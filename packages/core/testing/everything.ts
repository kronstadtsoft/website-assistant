import type { Piece } from '../src/backup/backup-store.ts';
import type { Database } from '../src/database.ts';

/** All that a backup of this database would hold, in its pieces. */
export async function everythingIn({ backup }: Pick<Database, 'backup'>): Promise<Piece[]> {
  const pieces: Piece[] = [];
  let after: string | null = null;
  for (;;) {
    const { piece, next } = await backup.read(after);
    pieces.push(piece);
    if (next === null) {
      return pieces;
    }
    after = next;
  }
}
