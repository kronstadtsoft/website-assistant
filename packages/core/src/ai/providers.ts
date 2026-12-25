// What the core needs from the companies that run the AI models.
import type { ChatModel } from '../answer/model.ts';
import type { Provider, Region } from '../shared/values.ts';

/** What opens an account at a provider. */
export interface AiKey {
  secret: string;
  region: Region;
  /** Only Anthropic has workspaces, and only a key of a whole organization must name one. */
  workspace: string | null;
}

/** A model that a site can use. */
export interface ModelInfo {
  /** Stays the same when the provider brings a newer version. */
  id: string;
  name: string;
  /** Null when it needs no key. */
  provider: Provider | null;
  /** USD for a million tokens, read and written. */
  price: { in: number; out: number };
  /** The model that a new site gets to check what this one writes. */
  judge: string;
}

export interface ProviderInfo {
  id: Provider;
  /** Where it can answer from. */
  regions: readonly Region[];
}

/** "not checked": the provider did not say. The key can still be good. */
export type KeyCheck = 'works' | 'refused' | 'needs a workspace' | 'not checked';

export interface AiProviders {
  all: readonly ProviderInfo[];
  models: readonly ModelInfo[];
  /** Null when there is no such model any more, or when it needs a key and there is none. */
  connect: (model: string, key: AiKey | null) => ChatModel | null;
  /** Costs nothing. */
  check: (provider: Provider, key: AiKey) => Promise<KeyCheck>;
}
