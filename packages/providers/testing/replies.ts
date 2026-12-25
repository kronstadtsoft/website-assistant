// The replies of each provider, as they come over the network.
import type { ModelSpec } from '../src/catalogue.ts';

const PRICE = { name: 'Model', in: 1, cacheRead: 0.1, cacheWrite: 1.25, out: 5 };

export const SPECS = {
  anthropic: {
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    effort: 'low',
    thinking: 0,
    ...PRICE,
  },
  openai: {
    provider: 'openai',
    model: 'gpt-6-luna',
    effort: 'low',
    thinking: 50,
    ...PRICE,
    cacheWrite: 1,
  },
  mistral: {
    provider: 'mistral',
    model: 'mistral-small-latest',
    thinking: 0,
    ...PRICE,
    cacheWrite: 1,
  },
} satisfies Record<string, ModelSpec>;
export type Maker = keyof typeof SPECS;

/** What the usage in the replies below costs. */
export const COSTS: Record<Maker, number> = {
  anthropic: 555_000,
  openai: 530_000,
  mistral: 1_250_000,
};

const REPLIES: Record<Maker, (text: string, cut: boolean) => unknown> = {
  anthropic: (text, cut) => ({
    id: 'm',
    type: 'message',
    role: 'assistant',
    model: 'm',
    content: [{ type: 'text', text }],
    stop_reason: cut ? 'max_tokens' : 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: 100,
      cache_read_input_tokens: 800,
      cache_creation_input_tokens: 100,
      output_tokens: 50,
    },
  }),
  openai: (text, cut) => ({
    id: 'r',
    object: 'response',
    created_at: 1,
    model: 'm',
    status: cut ? 'incomplete' : 'completed',
    incomplete_details: cut ? { reason: 'max_output_tokens' } : null,
    output: [
      {
        type: 'message',
        role: 'assistant',
        id: 'x',
        status: 'completed',
        content: [{ type: 'output_text', text, annotations: [] }],
      },
    ],
    usage: {
      input_tokens: 1000,
      input_tokens_details: { cached_tokens: 800 },
      output_tokens: 50,
      output_tokens_details: { reasoning_tokens: 0 },
    },
  }),
  mistral: (text, cut) => ({
    id: 'c',
    object: 'chat.completion',
    created: 1,
    model: 'm',
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content: text },
        finish_reason: cut ? 'length' : 'stop',
      },
    ],
    usage: { prompt_tokens: 1000, completion_tokens: 50, total_tokens: 1050 },
  }),
};

/** A whole reply, or one that was cut off because it became too long. */
export function replyOf(maker: Maker, text: string, end: 'whole' | 'cut' = 'whole'): unknown {
  return REPLIES[maker](text, end === 'cut');
}
