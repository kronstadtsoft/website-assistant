import { type AiProviders, PROVIDERS } from '@website-assistant/core';
import { infoOf, MODELS } from './catalogue.ts';
import { checkKey } from './check-key.ts';
import { createModel } from './model.ts';

export function createProviders(fetch: typeof globalThis.fetch): AiProviders {
  const send = withoutRedirects(fetch);
  return {
    all: PROVIDERS.map((id) => infoOf(id)),
    models: Object.entries(MODELS).map(([id, { name, provider, in: read, out, judge = id }]) => ({
      id,
      name,
      provider,
      price: { in: read, out },
      judge,
    })),
    connect(model, key) {
      const spec = Object.hasOwn(MODELS, model) ? MODELS[model] : undefined;
      if (!spec || !key || !infoOf(spec.provider).regions.includes(key.region)) {
        return null;
      }
      return createModel(spec, { key, fetch: send });
    },
    check: async (provider, key) => checkKey({ provider, key }, send),
  };
}

/**
 * If a provider sends us to another address we stay where we are, because the key would go there too. Such an answer
 * counts as a failed one.
 */
function withoutRedirects(fetch: typeof globalThis.fetch): typeof globalThis.fetch {
  // `manual`, because the `fetch` of a Worker does not know `error`.
  return async (address, init) => fetch(address, { ...init, redirect: 'manual' });
}
