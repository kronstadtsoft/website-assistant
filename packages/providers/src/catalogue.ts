// What a site can choose from. List prices in USD for a million tokens, read on 24.12.2026 from the providers' pages.
// A release brings new models and prices.
import {
  type AiKey,
  type Provider,
  type ProviderInfo,
  REGIONS,
  type Region,
} from '@website-assistant/core';

export interface ModelSpec {
  /** For people. */
  name: string;
  provider: Provider;
  /** As the provider calls it. */
  model: string;
  in: number;
  cacheRead: number;
  cacheWrite: number;
  out: number;
  /** Some models cost more when a prompt is long: everything in the call, that many times. */
  long?: { over: number; times: number };
  effort?: 'low' | 'medium' | 'high';
  /** How many tokens it may think before it writes, on top of what it writes. With 0 it does not think, and is faster. */
  thinking: number;
  /** Checks what this one writes, until somebody chooses another. Without it, the model checks its own answers. */
  judge?: string;
}

/** By a name that stays when the model gets a newer version, because the settings of sites hold it. */
export const MODELS: Readonly<Record<string, ModelSpec>> = {
  'claude-haiku': {
    name: 'Claude Haiku 5.5',
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    in: 0.1,
    cacheRead: 0.01,
    cacheWrite: 0.125,
    out: 0.5,
    long: { over: 100_000, times: 5 },
    effort: 'low',
    thinking: 0,
    // It finds twice as many mistakes. See RESULTS.md in packages/evals.
    judge: 'claude-haiku-thinking',
  },
  'claude-haiku-thinking': {
    name: 'Claude Haiku 5.5 Thinking',
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    in: 0.1,
    cacheRead: 0.01,
    cacheWrite: 0.125,
    out: 0.5,
    long: { over: 100_000, times: 5 },
    effort: 'low',
    thinking: 3000,
  },
  'claude-sonnet': {
    name: 'Claude Sonnet 5.6',
    provider: 'anthropic',
    model: 'claude-sonnet-5-6',
    in: 2,
    cacheRead: 0.1,
    cacheWrite: 2.5,
    out: 10,
    effort: 'medium',
    thinking: 5000,
  },
  'gpt-luna': {
    name: 'GPT-6 Luna',
    provider: 'openai',
    model: 'gpt-6-luna',
    in: 0.1,
    cacheRead: 0.01,
    cacheWrite: 0.1,
    out: 0.5,
    effort: 'low',
    thinking: 3000,
  },
  'gpt-terra': {
    name: 'GPT-6.1 Terra',
    provider: 'openai',
    model: 'gpt-6.1-terra',
    in: 1,
    cacheRead: 0.05,
    cacheWrite: 1,
    out: 5,
    effort: 'medium',
    thinking: 5000,
  },
  'mistral-small': {
    name: 'Mistral Small',
    provider: 'mistral',
    model: 'mistral-small-latest',
    in: 0.15,
    cacheRead: 0.15,
    cacheWrite: 0.15,
    out: 0.6,
    thinking: 0,
  },
};

/** Where the APIs are. Nobody can enter another address, so a key never goes anywhere else. */
const ADDRESSES: Readonly<Record<Provider, Partial<Record<Region, string>>>> = {
  anthropic: { world: 'https://api.anthropic.com/v1' },
  openai: { world: 'https://api.openai.com/v1', eu: 'https://eu.api.openai.com/v1' },
  mistral: { world: 'https://api.mistral.ai/v1', eu: 'https://api.eu.mistral.ai/v1' },
};

export function addressOf(provider: Provider, region: Region): string {
  const address = ADDRESSES[provider][region];
  if (address === undefined) {
    throw new Error(`${provider} does not answer from the region ${region}`);
  }
  return address;
}

export function infoOf(id: Provider): ProviderInfo {
  return { id, regions: REGIONS.filter((region) => ADDRESSES[id][region] !== undefined) };
}

/** Only a key of a whole Anthropic organization has to name a workspace. */
export function workspaceHeader({ workspace }: AiKey): Record<string, string> {
  return workspace === null ? {} : { 'anthropic-workspace-id': workspace };
}
