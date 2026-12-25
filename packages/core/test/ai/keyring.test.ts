import { describe, expect, it, vi } from 'vitest';
import { createKeyring, NewAiKey } from '../../src/ai/keyring.ts';
import type { AiKey, AiProviders, KeyCheck } from '../../src/ai/providers.ts';
import { demoModel, demoProviders } from '../../src/answer/demo-model.ts';
import { newKey } from '../../src/shared/seal.ts';
import { parse } from '../../src/shared/valid.ts';
import type { Staff } from '../../src/staff/staff.ts';
import { sampleSettings } from '../../testing/index.ts';
import { openShop, type Shop, SITE } from '../../testing/shop/shop.ts';

const KEY = { secret: 'sk-secret-1234', region: 'world', workspace: null } satisfies AiKey;
const CHOICE = { writer: 'claude', judge: 'demo' };

type Connect = AiProviders['connect'];

interface Setup {
  shop: Shop;
  ai: Staff['ai'];
  connect: ReturnType<typeof vi.fn<Connect>>;
  /** The names of the models that this site would get with the key that is stored now, or why there are none. */
  modelsFor: (choice?: typeof CHOICE, secret?: string) => Promise<string[] | string>;
}

/** For a provider that has no key yet. */
const FIRST = { key: KEY, expected: null };

/** A shop with a model that needs a key. The provider says this about every key. */
async function setup(check: KeyCheck = 'works'): Promise<Setup> {
  const shop = await openShop();
  const demo = demoProviders();
  const connect = vi.fn<Connect>((id, key) =>
    id === 'claude' && key ? { ...demoModel(), name: 'claude-1' } : demo.connect(id, key),
  );
  const claude = { id: 'claude', name: 'Claude', price: { in: 1, out: 5 }, judge: 'claude' };
  const providers: AiProviders = {
    all: [{ id: 'anthropic', regions: ['world'] }],
    models: [{ ...claude, provider: 'anthropic' }, ...demo.models],
    connect,
    check: async () => check,
  };
  const withKeys = shop.with({ providers });
  const { aiKeys } = shop.parts.database;
  return {
    shop: withKeys,
    ai: withKeys.staff.ai,
    connect,
    async modelsFor(choice = CHOICE, secret = shop.parts.secretsKey) {
      const opened = await createKeyring({ aiKeys, providers, secret }).pairFor(choice);
      return opened.ok ? [opened.it.writer.name, opened.it.judge.name] : opened.why;
    },
  };
}

describe('the key of a provider', () => {
  it('opens its models', async () => {
    const { ai, connect, modelsFor } = await setup();
    expect(await modelsFor()).toBe('no key');
    expect(await ai.addKey('anthropic', FIRST)).toBe('works');
    expect(await modelsFor()).toStrictEqual(['claude-1', 'demo']);
    expect(connect).toHaveBeenCalledWith('claude', KEY);
  });

  it('is stored encrypted, and staff see only how it ends', async () => {
    const { shop, ai } = await setup();
    await ai.addKey('anthropic', FIRST);
    const { keys } = await ai.state();
    const added = { author: 'ana', addedAt: shop.parts.clock.now() };
    expect(keys).toStrictEqual([
      { provider: 'anthropic', ending: '1234', region: 'world', canBeOpened: true, ...added },
    ]);
    const { anthropic } = await shop.parts.database.aiKeys.sealed();
    expect(atob(String(anthropic))).not.toContain('secret');
  });

  it('takes the place of the one before, and can be removed', async () => {
    const { shop, ai, modelsFor } = await setup();
    await ai.addKey('anthropic', FIRST);
    const expected = shop.parts.clock.now();
    const other = { ...KEY, secret: 'sk-other-5678' };
    await ai.addKey('anthropic', { key: other, expected });
    expect(await ai.state()).toMatchObject({ keys: [{ ending: '5678' }] });
    await ai.removeKey('anthropic', expected);
    expect(await modelsFor()).toBe('no key');
    await expect(ai.removeKey('anthropic', expected)).rejects.toThrow('not found');
  });

  it('is kept when somebody answers for the one before it', async () => {
    const { shop, ai } = await setup();
    await ai.addKey('anthropic', FIRST);
    const other = { ...KEY, secret: 'sk-other-5678' };
    await expect(ai.addKey('anthropic', { key: other, expected: null })).rejects.toThrow('changed');
    const seen = shop.parts.clock.now() - 1;
    await expect(ai.removeKey('anthropic', seen)).rejects.toThrow('changed');
    expect(await ai.state()).toMatchObject({ keys: [{ ending: '1234' }] });
  });

  it('is not even checked for a region from which the provider does not answer', async () => {
    const { ai } = await setup();
    const elsewhere = ai.addKey('anthropic', { ...FIRST, key: { ...KEY, region: 'eu' } });
    await expect(elsewhere).rejects.toThrow('not valid: key.region');
    expect(await ai.state()).toMatchObject({ keys: [] });
  });

  it.each<[KeyCheck, number]>([
    ['refused', 0],
    ['needs a workspace', 0],
    ['not checked', 1],
  ])('that is "%s" by the provider is stored %i times', async (check, times) => {
    const { ai } = await setup(check);
    expect(await ai.addKey('anthropic', FIRST)).toBe(check);
    const { keys } = await ai.state();
    expect(keys).toHaveLength(times);
  });

  it('must be entered again when the secret of the installation has changed', async () => {
    const { shop, ai, modelsFor } = await setup();
    await ai.addKey('anthropic', FIRST);
    const secretsKey = newKey();
    expect(await modelsFor(CHOICE, secretsKey)).toBe('key cannot be opened');
    const { staff } = shop.with({ secretsKey });
    expect(await staff.ai.state()).toMatchObject({ keys: [{ canBeOpened: false }] });
    await staff.ai.addKey('anthropic', { key: KEY, expected: shop.parts.clock.now() });
    expect(await modelsFor(CHOICE, secretsKey)).toStrictEqual(['claude-1', 'demo']);
  });

  it.each(['', 'sk-1234', 'two whole words', 'a line\nbreak-1234', 'ș'.repeat(20)])(
    'cannot be %j',
    (secret) => {
      expect(() => parse(NewAiKey, { ...KEY, secret })).toThrow('not valid: secret');
    },
  );

  it('is only for those who may change settings', async () => {
    const { shop } = await setup();
    const editor = await shop.staffAs('editor');
    await expect(editor.ai.addKey('anthropic', FIRST)).rejects.toThrow('not allowed');
    await expect(editor.ai.removeKey('anthropic', 0)).rejects.toThrow('not allowed');
  });
});

describe('a site', () => {
  it('can only choose models that there are', async () => {
    const { shop, modelsFor } = await setup();
    const models = { writer: 'claude', judge: 'gone' };
    const saved = shop.staff.sites.save(SITE, 0, sampleSettings({ models }));
    await expect(saved).rejects.toThrow('not valid: models.judge');
    expect(await modelsFor(models)).toBe('no key');
  });
});
