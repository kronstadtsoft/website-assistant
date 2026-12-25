import type { AiKey, KeyCheck, Provider } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createProviders } from '../src/index.ts';

const KEY = { secret: 'test', region: 'world', workspace: null } satisfies AiKey;

/** What core lets into one. */
const IN_A_TRACE = /^[\w .:/-]{1,80}$/u;

function answering(status: number): ReturnType<typeof vi.fn<typeof fetch>> {
  return vi.fn<typeof fetch>(async () => new Response(null, { status }));
}

describe('a key', () => {
  it.each<[number, Provider, KeyCheck]>([
    [200, 'openai', 'works'],
    [401, 'openai', 'refused'],
    // Such as a key that may ask models but not list them.
    [403, 'openai', 'not checked'],
    [500, 'mistral', 'not checked'],
    [400, 'anthropic', 'needs a workspace'],
    [400, 'mistral', 'not checked'],
    [307, 'openai', 'not checked'],
  ])('that gets %i from %s: %s', async (status, provider, check) => {
    expect(await createProviders(answering(status)).check(provider, KEY)).toBe(check);
  });

  it('is not judged when the provider cannot be reached', async () => {
    const offline = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'));
    expect(await createProviders(offline).check('openai', KEY)).toBe('not checked');
  });

  it('is sent only to its provider, in the form that this one wants', async () => {
    const network = answering(200);
    const { check } = createProviders(network);
    await check('anthropic', { ...KEY, workspace: 'w1' });
    await check('mistral', { ...KEY, region: 'eu' });
    expect(network.mock.calls).toMatchObject([
      [
        'https://api.anthropic.com/v1/models',
        { headers: { 'x-api-key': 'test', 'anthropic-workspace-id': 'w1' } },
      ],
      ['https://api.eu.mistral.ai/v1/models', { headers: { authorization: 'Bearer test' } }],
    ]);
  });
});

describe('a provider that sends us to another address', () => {
  it('is not followed, because the key would go there too', async () => {
    const network = answering(307);
    const { check, connect } = createProviders(network);
    await check('openai', KEY);
    const ask = {
      system: 's',
      reading: 'r',
      prompt: 'p',
      schema: z.object({}),
      maxOut: 1,
      keepReading: false,
    };
    await connect('claude-haiku', KEY)?.ask(ask, 1000);
    expect(network.mock.calls).toMatchObject([
      ['https://api.openai.com/v1/models', { redirect: 'manual' }],
      ['https://api.anthropic.com/v1/messages', { redirect: 'manual' }],
    ]);
  });
});

describe('the models', () => {
  const { all, models, connect } = createProviders(answering(200));

  it('belong to providers that the panel can show', () => {
    const known = all.map(({ id }) => id);
    const used = new Set(models.map(({ provider }) => provider));
    expect(used).toStrictEqual(new Set(known));
  });

  it('are checked by one that needs no other key', () => {
    const providerOf = new Map(models.map(({ id, provider }) => [id, provider]));
    for (const { provider, judge } of models) {
      expect(providerOf.get(judge)).toBe(provider);
    }
  });

  it('have names of their own that a trace takes, so that staff see what each of them costs', () => {
    const names = models.map(({ id }) => must(connect(id, KEY)).name);
    expect(new Set(names).size).toBe(models.length);
    expect(names.filter((name) => !IN_A_TRACE.test(name))).toStrictEqual([]);
  });

  it.each([
    ['is not known', 'constructor', KEY],
    ['has no key', 'claude-haiku', null],
    ['does not answer from the region of the key', 'claude-haiku', { ...KEY, region: 'eu' }],
  ] as const)('cannot be used when one %s', (_, model, key) => {
    expect(connect(model, key)).toBeNull();
  });
});
