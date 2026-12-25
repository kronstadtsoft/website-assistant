// Asks a provider for its list of models, which costs nothing.
import type { AiKey, KeyCheck, Provider } from '@website-assistant/core';
import { addressOf, workspaceHeader } from './catalogue.ts';

const TIMEOUT = 10_000;
const OK = 200;
const BAD_REQUEST = 400;
const UNAUTHORIZED = 401;

export async function checkKey(
  { provider, key }: { provider: Provider; key: AiKey },
  fetch: typeof globalThis.fetch,
): Promise<KeyCheck> {
  try {
    const { status, body } = await fetch(`${addressOf(provider, key.region)}/models`, {
      headers: headersFor(provider, key),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    // Nobody reads the list, and a Worker can only have a few connections open.
    await body?.cancel();
    return meaningOf(status, provider);
  } catch {
    return 'not checked';
  }
}

function headersFor(provider: Provider, key: AiKey): Record<string, string> {
  return provider === 'anthropic'
    ? { 'x-api-key': key.secret, 'anthropic-version': '2023-06-01', ...workspaceHeader(key) }
    : { authorization: `Bearer ${key.secret}` };
}

function meaningOf(status: number, provider: Provider): KeyCheck {
  if (status === OK) {
    return 'works';
  }
  if (status === UNAUTHORIZED) {
    return 'refused';
  }
  // Anthropic answers like this to a key of a whole organization that does not name a workspace, or names a wrong one.
  return status === BAD_REQUEST && provider === 'anthropic' ? 'needs a workspace' : 'not checked';
}
