import type { Keyring, KeyState } from '../ai/keyring.ts';
import type { AiKey, AiProviders, KeyCheck, ModelInfo, ProviderInfo } from '../ai/providers.ts';
import type { Provider } from '../shared/values.ts';
import type { AtWork } from './staff.ts';

/** The AI that sites can use. */
interface AiState {
  providers: readonly ProviderInfo[];
  models: readonly ModelInfo[];
  keys: KeyState[];
}

export interface AiDesk {
  state: () => Promise<AiState>;
  /**
   * All sites use the new key at once. It is not stored when the provider refuses it. `expected` is when the key was
   * added that it replaces, or null when there is none.
   */
  addKey: (
    provider: Provider,
    change: { key: AiKey; expected: number | null },
  ) => Promise<KeyCheck>;
  removeKey: (provider: Provider, expected: number) => Promise<void>;
}

export interface AiDeskDeps {
  providers: AiProviders;
  keyring: Keyring;
}

export function createAiDesk({ providers, keyring }: AiDeskDeps, { need, act }: AtWork): AiDesk {
  return {
    async state() {
      need('read');
      return { providers: providers.all, models: providers.models, keys: await keyring.list() };
    },
    addKey: async (provider, change) => keyring.add(act('settings'), provider, change),
    removeKey: async (provider, expected) => keyring.remove(act('settings'), provider, expected),
  };
}
