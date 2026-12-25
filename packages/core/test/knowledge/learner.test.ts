import { describe, expect, it, vi } from 'vitest';
import type { Embedder } from '../../src/knowledge/embedder.ts';
import { createLearner, type Learner } from '../../src/knowledge/learner.ts';
import { CUT } from '../../src/knowledge/passages.ts';
import { HOUR, MINUTE } from '../../src/shared/time.ts';
import { fillerTexts, sampleDraft } from '../../testing/index.ts';
import { openShop, type Shop, SITE } from '../../testing/shop/shop.ts';

type Embed = Embedder['embed'];

const FILLERS = fillerTexts();

/** Every text gets a vector. */
async function simple(texts: string[]): Promise<number[][]> {
  return texts.map(() => [1]);
}

/** But not one with this word. */
function simpleBut(word: string, failure: Error): Embed {
  return async (texts) =>
    texts.some((text) => text.includes(word)) ? Promise.reject(failure) : simple(texts);
}

function learnerOf({ parts: { database, clock } }: Shop, embed: Embed): Learner {
  return createLearner({ vectors: database.vectors, embedder: { model: 'm', embed }, clock });
}

/** A shop with a text of its own, and with so many others that it cannot be read whole. */
async function largeShop(): Promise<Shop> {
  const shop = await openShop();
  for (const { textId, title, body } of FILLERS) {
    await shop.publish(textId, sampleDraft(body, { title }));
  }
  return shop;
}

describe('the learner', () => {
  it('learns every text once', async () => {
    const { learn } = learnerOf(await largeShop(), simple);
    expect(await learn()).toBe(FILLERS.length + 1);
    expect(await learn()).toBe(0);
  });

  it('leaves out a site that is small enough to be read whole', async () => {
    const embed = vi.fn<Embed>(simple);
    expect(await learnerOf(await openShop(), embed).learn()).toBe(0);
    expect(embed).not.toHaveBeenCalled();
  });

  it('goes on in the next run when it takes long', async () => {
    const shop = await largeShop();
    const { learn } = learnerOf(shop, async (texts) => {
      shop.parts.clock.at += MINUTE;
      return simple(texts);
    });
    // Each of the long texts has ten passages, and fifty are learned at once.
    expect([await learn(), await learn(), await learn(), await learn()]).toStrictEqual([
      5, 5, 1, 0,
    ]);
  });

  it('learns the other texts when some of them cannot be learned', async () => {
    const shop = await largeShop();
    const failure = new Error('not this one');
    const { learn } = learnerOf(shop, simpleBut('Program', failure));
    await expect(learn()).rejects.toThrow(failure);
    expect(await shop.parts.database.vectors.ofSite(SITE, `m ${CUT}`)).toHaveLength(10);
  });

  it('begins with others every hour, so that a few bad ones do not stop it for ever', async () => {
    const shop = await largeShop();
    for (const name of ['0', '00', '000', '0000']) {
      await shop.publish(name, sampleDraft('Stricat', { title: 'Stricat' }));
    }
    const { learn } = learnerOf(shop, simpleBut('Stricat', new Error('not this one')));
    for (let hour = 0; hour < 24; hour += 1) {
      await expect(learn()).rejects.toThrow('not this one');
      shop.parts.clock.at += HOUR;
    }
    expect(await shop.parts.database.vectors.ofSite(SITE, `m ${CUT}`)).toHaveLength(11);
  });

  it('gives up soon when the model takes nothing', async () => {
    const shop = await largeShop();
    for (const { textId, title, body } of FILLERS) {
      await shop.publish(`more-${textId}`, sampleDraft(body, { title }));
    }
    const embed = vi.fn<Embed>().mockRejectedValue(new Error('no models today'));
    await expect(learnerOf(shop, embed).learn()).rejects.toThrow('no models today');
    // Several together, and then three of them alone.
    expect(embed).toHaveBeenCalledTimes(4);
  });
});
