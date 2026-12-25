// The keys of the AI providers. They are stored encrypted, and nobody gets to see one again.
import { z } from 'zod';
import type { ChatModel } from '../answer/model.ts';
import type { ModelPair } from '../answer/model-tasks.ts';
import type { Act } from '../audit/audit.ts';
import { open, seal } from '../shared/seal.ts';
import { NotValidError } from '../shared/valid.ts';
import { type Provider, REGIONS, type Region } from '../shared/values.ts';
import type { AiKeyState, AiKeyStore } from './ai-key-store.ts';
import type { AiKey, AiProviders, KeyCheck } from './providers.ts';

const MAX_KEY = 500;
/** A key and a workspace travel in headers, so they hold no spaces and nothing that could end one. */
const PLAIN = /^[!-~]+$/u;
/** Staff see how a key ends, so it must be much longer than that. */
const ENDING = 4;
const MIN_KEY = 12;

const PlainText = z.string().trim().max(MAX_KEY).regex(PLAIN);
export const NewAiKey = z.strictObject({
  secret: PlainText.min(MIN_KEY),
  region: z.enum(REGIONS),
  workspace: PlainText.nullable(),
}) satisfies z.ZodType<AiKey>;

/** The models of a site, by their identifiers in the list of the providers. */
interface ModelChoice {
  writer: string;
  judge: string;
}

/** A key cannot be opened when `SECRETS_KEY` is not the one that sealed it. Then somebody must enter it again. */
type Closed = 'no such model' | 'no key' | 'key cannot be opened';
type Opened<T> = { ok: true; it: T } | { ok: false; why: Closed };

/** What staff see of a key. */
export interface KeyState extends AiKeyState {
  canBeOpened: boolean;
}

export interface Keyring {
  pairFor: (choice: ModelChoice) => Promise<Opened<ModelPair>>;
  list: () => Promise<KeyState[]>;
  /**
   * Asks the provider first. A key that it refuses is not stored. `expected` is when the key was added that this one
   * replaces, or null when there is none.
   */
  add: (
    act: Act,
    provider: Provider,
    change: { key: AiKey; expected: number | null },
  ) => Promise<KeyCheck>;
  remove: (act: Act, provider: Provider, expected: number) => Promise<void>;
}

export interface KeyringDeps {
  aiKeys: AiKeyStore;
  providers: AiProviders;
  /** Encrypts the keys. Whoever loses it must enter them again. */
  secret: string;
}

export function createKeyring({ aiKeys, providers, secret }: KeyringDeps): Keyring {
  async function keyOf(provider: Provider, sealed: string | undefined): Promise<Opened<AiKey>> {
    if (sealed === undefined) {
      return { ok: false, why: 'no key' };
    }
    try {
      const lock = { key: secret, use: sealFor(provider), form: NewAiKey };
      return { ok: true, it: await open(lock, Uint8Array.fromBase64(sealed)) };
    } catch {
      return { ok: false, why: 'key cannot be opened' };
    }
  }

  async function modelCalled(
    id: string,
    sealed: Partial<Record<Provider, string>>,
  ): Promise<Opened<ChatModel>> {
    const listed = providers.models.find((model) => model.id === id);
    const provider = listed?.provider ?? null;
    const key = provider === null ? null : await keyOf(provider, sealed[provider]);
    if (key && !key.ok) {
      return key;
    }
    const model = providers.connect(id, key && key.it);
    return model ? { ok: true, it: model } : { ok: false, why: 'no such model' };
  }

  function regionsOf(provider: Provider): readonly Region[] {
    return providers.all.find(({ id }) => id === provider)?.regions ?? [];
  }

  return {
    async pairFor({ writer, judge }) {
      const sealed = await aiKeys.sealed();
      const [first, second] = [await modelCalled(writer, sealed), await modelCalled(judge, sealed)];
      if (!first.ok) {
        return first;
      }
      return second.ok ? { ok: true, it: { writer: first.it, judge: second.it } } : second;
    },

    async list() {
      const [keys, sealed] = await Promise.all([aiKeys.list(), aiKeys.sealed()]);
      return Promise.all(
        keys.map(async (key) => {
          const { ok } = await keyOf(key.provider, sealed[key.provider]);
          return { ...key, canBeOpened: ok };
        }),
      );
    },

    async add(act, provider, { key, expected }) {
      if (!regionsOf(provider).includes(key.region)) {
        throw new NotValidError([{ path: 'key.region', message: 'not a region of this provider' }]);
      }
      const check = await providers.check(provider, key);
      if (check === 'works' || check === 'not checked') {
        const sealed = await seal(secret, sealFor(provider), key);
        await aiKeys.save(act, {
          provider,
          sealed: sealed.toBase64(),
          ending: key.secret.slice(-ENDING),
          region: key.region,
          expected,
        });
      }
      return check;
    },

    remove: aiKeys.remove,
  };
}

/** Part of the seal, so that a key opens only for its own provider. */
function sealFor(provider: Provider): string {
  return `ai key/${provider}`;
}
