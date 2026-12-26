import { isVariable } from '../look/font-tables.ts';
import { FileId, filesOf, type Look } from '../look/look.ts';
import { fileFrom, kindOf, type LookFile, type LookFileStore } from '../look/look-files.ts';
import { filesIn, type PackedLook, pack } from '../look/packed-look.ts';
import { found } from '../shared/errors.ts';
import type { Bytes } from '../shared/seal.ts';
import { NotValidError } from '../shared/valid.ts';
import type { AtWork } from './staff.ts';

/** The looks themselves are part of the settings of a site. Here are their files, and the way to another installation. */
export interface LookDesk {
  /** Takes a PNG picture or a WOFF2 font. It is deleted after a day, unless a saved look uses it. */
  add: (data: Bytes) => Promise<{ id: string; isVariable: boolean }>;
  file: (id: string) => Promise<LookFile>;
  /** One file with everything that the look needs. */
  pack: (look: Look) => Promise<PackedLook>;
  /** The look in such a file, ready for a site of this installation. */
  unpack: (packed: PackedLook) => Promise<Look>;
}

export function createLookDesk(files: LookFileStore, { need, act }: AtWork): LookDesk {
  async function fileOf(id: string): Promise<LookFile> {
    return found(FileId.safeParse(id).success ? await files.get(id) : null);
  }

  return {
    async add(data) {
      const by = act('settings');
      const kind = kindOf(data);
      if (kind === null) {
        throw new NotValidError([{ path: 'file', message: 'must be a small PNG or WOFF2 file' }]);
      }
      const file = await fileFrom(data);
      await files.keep(by, [file]);
      return { id: file.id, isVariable: kind === 'font/woff2' && isVariable(data) };
    },
    async file(id) {
      need('settings');
      return fileOf(id);
    },
    async pack(look) {
      need('settings');
      return pack(look, await Promise.all(filesOf(look).map(async (id) => fileOf(id))));
    },
    async unpack(packed) {
      const by = act('settings');
      await files.keep(by, await filesIn(packed));
      return packed.look;
    },
  };
}
