// The pictures and fonts of the looks. Each is known by the hash of what is in it, so the same one is there only once,
// and what stands at its address never changes.
import type { Act } from '../audit/audit.ts';
import type { Bytes } from '../shared/seal.ts';
import { toHex } from '../shared/secrets.ts';
import { MAX_LOOK } from './choices.ts';

export interface LookFile {
  id: string;
  data: Bytes;
}

export interface LookFileStore {
  get: (id: string) => Promise<LookFile | null>;
  /** From now on, a saved look can use them. */
  keep: (act: Act, files: LookFile[]) => Promise<void>;
  /** Deletes those that came before this and that no saved look uses. Returns how many. */
  expire: (before: number) => Promise<number>;
}

export async function fileFrom(data: Bytes): Promise<LookFile> {
  return { id: toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', data))), data };
}

/** What a file is, from what is in it and not from its name. */
export type Kind = 'image/png' | 'font/woff2';

const PNG = Uint8Array.fromHex('89504e470d0a1a0a');
/** After its first part, IHDR, which has its size. */
const PNG_WIDTH = 16;
const PNG_HEIGHT = 20;
const WOFF2 = new TextEncoder().encode('wOF2');

/** Null when it is neither, or too large. */
export function kindOf(data: Bytes): Kind | null {
  if (startsWith(data, PNG) && data.length <= MAX_LOOK.picture) {
    const view = new DataView(data.buffer, data.byteOffset);
    const isWhole = data.length > PNG_HEIGHT + PNG.length;
    const side = isWhole ? Math.max(view.getUint32(PNG_WIDTH), view.getUint32(PNG_HEIGHT)) : 0;
    return side > 0 && side <= MAX_LOOK.side ? 'image/png' : null;
  }
  return startsWith(data, WOFF2) && data.length <= MAX_LOOK.font ? 'font/woff2' : null;
}

function startsWith(data: Bytes, start: Bytes): boolean {
  return start.every((byte, index) => data[index] === byte);
}
