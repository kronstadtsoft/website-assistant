// The real library against made-up network replies, because the cost depends on what really came over the network.
import type { AiKey, Ask, Tried } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createModel, type ModelOptions } from '../src/model.ts';
import { costOf } from '../src/price.ts';
import { COSTS, type Maker, replyOf, SPECS } from '../testing/replies.ts';

const ASK: Ask<{ a: number }> = {
  system: 'the rules',
  reading: 's'.repeat(400),
  prompt: 'the question',
  schema: z.object({ a: z.number() }),
  maxOut: 100,
  keepReading: true,
};
const KEY = { secret: 'test', region: 'world', workspace: null } satisfies AiKey;
const MAKERS: Maker[] = ['anthropic', 'openai', 'mistral'];

type Step = { status?: number; body: unknown } | 'lost';

function refused(status: number): Step {
  return { status, body: { type: 'error', error: { type: 'x', message: 'the question' } } };
}

function responseTo(step: Step): Response {
  if (step === 'lost') {
    throw new TypeError('fetch failed');
  }
  const body = typeof step.body === 'string' ? step.body : JSON.stringify(step.body);
  const headers = { 'content-type': 'application/json' };
  return new Response(body, { status: step.status ?? 200, headers });
}

interface Setup {
  sent: { url: string; headers: Headers; body: unknown }[];
  highest: number;
  ask: (changes?: Partial<typeof ASK>) => Promise<Tried<{ a: number }>>;
}

/** A model whose network gives this reply. */
function setup(
  maker: Maker,
  step: Step,
  { within = 1000, ...options }: Partial<ModelOptions> & { within?: number } = {},
): Setup {
  const sent: Setup['sent'] = [];
  const model = createModel(SPECS[maker], {
    key: KEY,
    async fetch(url, init) {
      const body: unknown = JSON.parse(z.string().parse(init?.body));
      sent.push({ url: z.string().parse(url), headers: new Headers(init?.headers), body });
      return responseTo(step);
    },
    ...options,
  });
  return {
    sent,
    highest: model.highestCost(ASK),
    ask: async (changes) => model.ask({ ...ASK, ...changes }, within),
  };
}

/** A network that never answers, but gives up when it is told to. */
const silent: typeof fetch = async (_, init) =>
  new Promise((_resolve, reject) => {
    const signal = must(init?.signal);
    signal.addEventListener('abort', () => {
      reject(new DOMException('too slow', 'TimeoutError'));
    });
  });

describe.each(MAKERS)('%s', (maker) => {
  const good = { body: replyOf(maker, '{"a":1}') };
  const cost = COSTS[maker];

  it('returns the value with its real cost', async () => {
    const { ask, sent } = setup(maker, good);
    const result = { ok: true, value: { a: 1 } };
    expect(await ask()).toMatchObject({ result, nanoUsd: cost, again: false });
    expect(sent).toHaveLength(1);
  });

  it.each(['{"a":"x"}', 'not json'])('pays for a reply in another form: %s', async (text) => {
    const { ask } = setup(maker, { body: replyOf(maker, text) });
    const result = { ok: false, kind: 'reply', reason: 'bad format' };
    expect(await ask()).toMatchObject({ result, nanoUsd: cost, again: false });
  });

  it('refuses an answer that was cut off, even if it looks complete', async () => {
    const { ask } = setup(maker, { body: replyOf(maker, '{"a":1}', 'cut') });
    const result = { ok: false, kind: 'reply', reason: 'stopped: length' };
    expect(await ask()).toMatchObject({ result, nanoUsd: cost });
  });

  it('counts the highest cost for a reply that cannot be read', async () => {
    const { ask, highest } = setup(maker, { body: '<html>' });
    const result = { ok: false, kind: 'call' };
    expect(await ask()).toMatchObject({ result, nanoUsd: highest, again: false });
  });

  it.each([-100, 0])('counts the highest cost for a bill that cannot be: %d', async (tokens) => {
    const reply = z
      .object({ usage: z.looseObject({}) })
      .loose()
      .parse(good.body);
    const impossible = {
      input_tokens: tokens,
      prompt_tokens: tokens,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    };
    const { ask, highest } = setup(maker, {
      body: { ...reply, usage: { ...reply.usage, ...impossible } },
    });
    const tried = await ask();
    expect(tried.nanoUsd).toBe(highest);
  });

  it('calls the network the way that the `fetch` of a Worker wants it', async () => {
    const owners: unknown[] = [];
    async function network(this: unknown): Promise<Response> {
      owners.push(this);
      return responseTo(good);
    }
    const { ask } = setup(maker, good, { fetch: network });
    await ask();
    expect(owners).toStrictEqual([undefined]);
  });

  it('can be asked again after 429, which costs nothing', async () => {
    const result = { ok: false, kind: 'call', reason: 'http 429' };
    const { ask } = setup(maker, refused(429));
    expect(await ask()).toMatchObject({ result, nanoUsd: 0, again: true });
  });

  it('can be asked again after 500, which counts as the highest cost', async () => {
    const { ask, highest, sent } = setup(maker, refused(500));
    const result = { ok: false, kind: 'call', reason: 'http 500' };
    expect(await ask()).toMatchObject({ result, nanoUsd: highest, again: true });
    expect(sent).toHaveLength(1);
  });

  it.each([400, 401])('does not repeat or pay a refusal with %s', async (status) => {
    const { ask } = setup(maker, refused(status));
    const result = { ok: false, reason: `http ${status}` };
    expect(await ask()).toMatchObject({ result, nanoUsd: 0, again: false });
  });

  it.each([
    ['is lost', {}],
    ['takes too long', { within: 30, fetch: silent }],
  ])('counts the highest cost when the connection %s', async (_, options) => {
    const { ask, highest } = setup(maker, 'lost', options);
    const result = { ok: false, kind: 'call' };
    expect(await ask()).toMatchObject({ result, nanoUsd: highest, again: false });
  });

  it('does not follow a provider that sends it elsewhere', async () => {
    const { ask, highest } = setup(maker, { status: 307, body: {} });
    const result = { ok: false, kind: 'call', reason: 'http 307' };
    expect(await ask()).toMatchObject({ result, nanoUsd: highest, again: false });
  });

  it.each<Step>([refused(400), refused(500), 'lost', { body: '<html>' }])(
    'never puts the question into the reason: %j',
    async (step) => {
      const { ask } = setup(maker, step);
      expect(JSON.stringify(await ask())).not.toContain('question');
    },
  );
});

describe('a reply of OpenAI', () => {
  it('is refused when it is incomplete, also when nobody says why', async () => {
    const reply = z.looseObject({}).parse(replyOf('openai', '{"a":1}'));
    const { ask } = setup('openai', { body: { ...reply, status: 'incomplete' } });
    const result = { ok: false, kind: 'reply', reason: 'stopped: incomplete' };
    expect(await ask()).toMatchObject({ result, nanoUsd: COSTS.openai });
  });
});

describe('the price', () => {
  const spec = { ...SPECS.anthropic, long: { over: 1000, times: 5 } };
  const usage = { fresh: 0, cacheRead: 900, cacheWrite: 100, out: 10 };

  it('goes up for the whole call when the prompt is long', () => {
    expect(costOf(spec, usage)).toBe(265_000);
    expect(costOf(spec, { ...usage, fresh: 1 })).toBe(5 * 266_000);
  });

  it('is usually below the highest one, which depends on whether the provider keeps the text', () => {
    const { highestCost } = createModel(SPECS.anthropic, { key: KEY, fetch: silent });
    expect(highestCost(ASK)).toBeGreaterThan(COSTS.anthropic);
    expect(highestCost(ASK)).toBeGreaterThan(highestCost({ ...ASK, keepReading: false }));
  });
});

describe('what is sent', () => {
  const good = { body: replyOf('anthropic', '{"a":1}') };

  it('asks Anthropic to keep the texts only when the next question needs them again', async () => {
    const { ask, sent } = setup('anthropic', good);
    await ask();
    await ask({ keepReading: false });
    const [read, asked] = [ASK.reading, ASK.prompt].map((text) => ({ type: 'text', text }));
    const system = [{ type: 'text', text: ASK.system }];
    const kept = { ...read, cache_control: { type: 'ephemeral' } };
    expect(sent).toMatchObject([
      { body: { system, messages: [{ role: 'user', content: [kept, asked] }] } },
      { body: { system, messages: [{ role: 'user', content: [read, asked] }] } },
    ]);
    expect(JSON.stringify(must(sent[1]).body)).not.toContain('cache_control');
  });

  it.each([null, 'w1'])('names the Anthropic workspace of the key: %s', async (workspace) => {
    const { ask, sent } = setup('anthropic', good, { key: { ...KEY, workspace } });
    await ask();
    expect(must(sent[0]).headers.get('anthropic-workspace-id')).toBe(workspace);
  });

  it.each([
    ['anthropic', 'https://api.anthropic.com/v1/messages', 'max_tokens'],
    ['openai', 'https://api.openai.com/v1/responses', 'max_output_tokens'],
    ['mistral', 'https://api.mistral.ai/v1/chat/completions', 'max_tokens'],
  ] as const)(
    'goes to %s, with the most that it may think and write',
    async (maker, url, limit) => {
      const { ask, sent } = setup(maker, { body: replyOf(maker, '{"a":1}') });
      await ask();
      expect(sent).toMatchObject([{ url, body: { [limit]: ASK.maxOut + SPECS[maker].thinking } }]);
    },
  );

  it('asks Claude not to think when it has no tokens for it', async () => {
    const { ask, sent } = setup('anthropic', good);
    await ask();
    expect(must(sent[0]).body).toMatchObject({
      thinking: { type: 'disabled' },
      output_config: { effort: 'low' },
    });
  });

  it('asks OpenAI not to store the text', async () => {
    const { ask, sent } = setup('openai', { body: replyOf('openai', '{"a":1}') });
    await ask();
    expect(must(sent[0]).body).toMatchObject({ store: false });
  });

  it.each([
    ['openai', 'https://eu.api.openai.com/v1/responses'],
    ['mistral', 'https://api.eu.mistral.ai/v1/chat/completions'],
  ] as const)('goes to the EU with a key for it, for a tenth more: %s', async (maker, url) => {
    const reply = { body: replyOf(maker, '{"a":1}') };
    const { ask, sent } = setup(maker, reply, { key: { ...KEY, region: 'eu' } });
    expect(await ask()).toMatchObject({ nanoUsd: COSTS[maker] * 1.1 });
    expect(must(sent[0]).url).toBe(url);
  });
});
