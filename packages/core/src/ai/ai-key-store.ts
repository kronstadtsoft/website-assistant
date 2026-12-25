import type { Act } from '../audit/audit.ts';
import type { Provider, Region } from '../shared/values.ts';

/** What staff see of a key. The key itself is never shown again. */
export interface AiKeyState {
  provider: Provider;
  /** Its last letters, to tell it from others. */
  ending: string;
  region: Region;
  /** Who added it, by the name they had then. */
  author: string;
  addedAt: number;
}

export interface AiKeyStore {
  list: () => Promise<AiKeyState[]>;
  /** The keys as they were sealed. */
  sealed: () => Promise<Partial<Record<Provider, string>>>;
  /** Takes the place of the one before. `expected` is when that one was added, or null when there is none. */
  save: (
    act: Act,
    key: Pick<AiKeyState, 'provider' | 'ending' | 'region'> & {
      sealed: string;
      expected: number | null;
    },
  ) => Promise<void>;
  /** The key that was added at `expected`. */
  remove: (act: Act, provider: Provider, expected: number) => Promise<void>;
}
