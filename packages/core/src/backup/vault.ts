import { z } from 'zod';
import type { BlobStore } from '../shared/blobs.ts';
import { found } from '../shared/errors.ts';
import { open, seal } from '../shared/seal.ts';
import { hashOf } from '../shared/secrets.ts';
import { DAY } from '../shared/time.ts';
import { Piece } from './backup-store.ts';

/** What one run of the timer wrote. */
export const Part = z.strictObject({ run: z.string(), pieces: z.number() });
export type Part = z.infer<typeof Part>;

/** Written last. A backup without it stopped halfway: it is not listed and cannot be restored. */
const Contents = z.strictObject({ format: z.number(), parts: z.array(Part) });
type Contents = z.infer<typeof Contents>;

/** Each piece has a name of its own, so a run that is late can never write over one of another run. */
export interface PieceName {
  run: string;
  /** From 1. */
  number: number;
}

const CONTENTS = 'backup/';
const PIECES = 'backup-pieces/';
const PIECE_DIGITS = 6;

/**
 * Backups as encrypted files. The name of a file is part of its seal, so no piece can take the place of another one.
 * A backup is known by the moment when it began, such as 2026-01-31T02:23:00.000Z.
 */
export interface Vault {
  /** Those that are complete, the oldest first. */
  list: () => Promise<string[]>;
  contents: (backup: string) => Promise<Contents>;
  piece: (backup: string, piece: PieceName) => Promise<Piece>;
  writePiece: (backup: string, name: PieceName, piece: Piece) => Promise<void>;
  /** Tells whether two pieces were written with the same key. It says nothing about the key itself. */
  keyHash: () => Promise<string>;
  /** The last step of a backup. */
  complete: (backup: string, contents: Contents) => Promise<void>;
  /** Deletes every backup that began before this moment, also those that were never completed. */
  clear: (before: number) => Promise<void>;
}

/** In the order in which they were written. */
export function piecesOf(parts: Part[]): PieceName[] {
  return parts.flatMap(({ run, pieces }) =>
    Array.from({ length: pieces }, (_, index) => ({ run, number: index + 1 })),
  );
}

export function createVault(files: BlobStore, key: string): Vault {
  async function read<T>(name: string, form: z.ZodType<T>): Promise<T> {
    return open({ key, use: name, form }, found(await files.read(name)));
  }
  async function write(name: string, value: Contents | Piece): Promise<void> {
    await files.write(name, await seal(key, name, value));
  }
  async function removeBefore(folder: string, moment: number): Promise<void> {
    const before = `${folder}${new Date(moment).toISOString()}`;
    await files.remove(await files.list(folder, { before }));
  }

  return {
    async list() {
      const names = await files.list(CONTENTS);
      return names.map((name) => name.slice(CONTENTS.length));
    },
    contents: async (backup) => read(`${CONTENTS}${backup}`, Contents),
    piece: async (backup, name) => read(fileOf(backup, name), Piece),
    writePiece: async (backup, name, piece) => write(fileOf(backup, name), piece),
    keyHash: async () => hashOf(key),
    complete: async (backup, contents) => write(`${CONTENTS}${backup}`, contents),
    async clear(before) {
      await removeBefore(CONTENTS, before);
      // A day later, so that a restore that has just begun still finds all of them.
      await removeBefore(PIECES, before - DAY);
    },
  };
}

function fileOf(backup: string, { run, number }: PieceName): string {
  return `${PIECES}${backup}/${run}/${String(number).padStart(PIECE_DIGITS, '0')}`;
}
