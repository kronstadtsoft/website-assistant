import type { Bytes } from './seal.ts';

/** Files by name. */
export interface BlobStore {
  read: (name: string) => Promise<Bytes | null>;
  /** Takes the place of a file with the same name. */
  write: (name: string, data: Bytes) => Promise<void>;
  /** In the order of the names, up to `before` without that one itself. */
  list: (prefix: string, range?: { before?: string }) => Promise<string[]>;
  remove: (names: string[]) => Promise<void>;
}
