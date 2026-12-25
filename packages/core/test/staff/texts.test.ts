import { describe, expect, it } from 'vitest';
import { sampleDraft } from '../../testing/index.ts';
import { openShop, TEXT } from '../../testing/shop/shop.ts';

describe('a text', () => {
  it('that was corrected is a new version, and visitors do not get it yet', async () => {
    const shop = await openShop();
    const { texts } = shop.staff;
    const draft = sampleDraft('doi', { url: 'https://example.test/', startsAt: 4, endsAt: 5 });
    await texts.save(TEXT, 1, draft);
    const { revisions } = await texts.read(TEXT);
    expect(revisions).toMatchObject([{ ...draft, number: 2 }, { number: 1 }]);
    expect(await shop.publicBodies()).toStrictEqual(['unu']);
  });
});
