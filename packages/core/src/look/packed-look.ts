// A look in one file, with its pictures and fonts, to take it to another installation.
import { z } from 'zod';
import { NotValidError } from '../shared/valid.ts';
import { MAX_LOOK } from './choices.ts';
import { FileId, fontsOf, Look, picturesOf } from './look.ts';
import { fileFrom, kindOf, type LookFile } from './look-files.ts';

/** What base64 makes of three bytes. */
const LETTERS = 4;
const BYTES = 3;
const MAX_LETTERS = (Math.max(MAX_LOOK.picture, MAX_LOOK.font) / BYTES + 1) * LETTERS;

export const PackedLook = z.strictObject({
  /** Says what the file is, and in which form. */
  websiteAssistantLook: z.literal(1),
  look: Look,
  /** Each by its id, in base64. */
  files: z.record(FileId, z.base64().max(MAX_LETTERS)).default({}),
});
export type PackedLook = z.infer<typeof PackedLook>;

export function pack(look: Look, files: LookFile[]): PackedLook {
  return {
    websiteAssistantLook: 1,
    look,
    files: Object.fromEntries(files.map(({ id, data }) => [id, data.toBase64()])),
  };
}

/** The files that the look uses. Each must be there, and be what the look says that it is. */
export async function filesIn({ look, files }: PackedLook): Promise<LookFile[]> {
  const wanted = [
    ...picturesOf(look).map((id) => ({ id, kind: 'image/png' })),
    ...fontsOf(look).map((id) => ({ id, kind: 'font/woff2' })),
  ];
  return Promise.all(
    wanted.map(async ({ id, kind }) => {
      const file = await fileFrom(Uint8Array.fromBase64(files[id] ?? ''));
      if (file.id !== id || kindOf(file.data) !== kind) {
        throw new NotValidError([
          { path: `files.${id}`, message: 'is missing, or is another file' },
        ]);
      }
      return file;
    }),
  );
}
