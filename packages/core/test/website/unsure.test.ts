import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/shared/time.ts';
import type { PageRead } from '../../src/website/web-reader.ts';
import { ADDRESS, pageOf, sampleWebsite } from '../../testing/index.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { MENU, type Reading, reading } from './given-reading.ts';

const LIST = `${ADDRESS}lista`;

/** The next day, the website answers like this. */
async function nextDay(
  { reader, run, shop }: Reading,
  pages: Record<string, PageRead>,
): Promise<string[]> {
  for (const [url, page] of Object.entries(pages)) {
    reader.pages.set(url, page);
  }
  shop.parts.clock.at += DAY;
  await run();
  return shop.publicBodies();
}

/** A page that names another one as its original. */
function copyOf(other: string, body: string, title = 'Meniu'): PageRead {
  return { ...pageOf(body), title, sameAs: other };
}

describe('a page that nobody found any more', () => {
  const LEADS = { [ADDRESS]: pageOf('acasă', LIST), [LIST]: pageOf('toate', MENU) };

  it('is gone when all of the website was read', async () => {
    const all = await reading({ ...LEADS, [MENU]: pageOf('pizza') });
    await all.run();
    expect(await nextDay(all, { [LIST]: pageOf('toate') })).not.toContain('pizza');
  });

  it.each(['too large', 'failed', 'refused'] as const)(
    'is asked itself when the one that led there is %s',
    async (state) => {
      const all = await reading({ ...LEADS, [MENU]: pageOf('pizza') });
      await all.run();
      const after = await nextDay(all, { [LIST]: { state }, [MENU]: pageOf('paste') });
      expect(after).toContain('paste');
      expect(await nextDay(all, { [MENU]: { state: 'missing' } })).not.toContain('paste');
    },
  );

  it('is there for as long as it answers, however long the list of the website is broken', async () => {
    const all = await reading({ [ADDRESS]: pageOf('acasă'), [MENU]: pageOf('pizza') });
    all.reader.listed = { pages: [MENU], isWhole: true };
    await all.run();
    all.reader.listed = { pages: [], isWhole: false };
    for (let days = 0; days < 31; days += 1) {
      expect(await nextDay(all, {})).toContain('pizza');
    }
  });

  it('loses its text at once when nothing else can be read and the rules forbid it now', async () => {
    const all = await reading({ [ADDRESS]: pageOf('acasă', MENU), [MENU]: pageOf('pizza') });
    await all.run();
    expect(await nextDay(all, { [ADDRESS]: { state: 'failed' } })).toContain('pizza');
    all.reader.forbidden.add(MENU);
    expect(await nextDay(all, {})).not.toContain('pizza');
  });
});

describe('a page that names another one as its original', () => {
  const VIEW = `${MENU}?sort=pret`;
  const ORIGINAL = { ...pageOf('pizza'), title: 'Meniu' };

  it('is left to it when both have the same title', async () => {
    const others = ['contact', 'blog', 'oferte'].map((name) => `${ADDRESS}${name}`);
    const { run, states } = await reading({
      [ADDRESS]: pageOf('acasă', VIEW, ...others),
      [VIEW]: copyOf(MENU, 'pizza, ieftine'),
      [MENU]: { ...ORIGINAL, sameAs: `${MENU}/` },
      // These name another page by mistake.
      [`${ADDRESS}contact`]: copyOf(ADDRESS, 'telefon', 'Despre acasă'),
      [`${ADDRESS}blog`]: copyOf('https://other.example.com/blog', 'noutăți'),
      [`${ADDRESS}oferte`]: copyOf(MENU, 'două la preț de una', 'Oferte'),
    });
    await run();
    expect(await states()).toStrictEqual({
      '/': 'read',
      '/blog': 'read',
      '/contact': 'read',
      '/meniu': 'read',
      '/meniu?sort=pret': 'copy',
      '/oferte': 'read',
    });
  });

  it('is there for visitors when it is the start page, whatever it names', async () => {
    const { run, shop } = await reading({
      [ADDRESS]: { ...pageOf('acasă', `${ADDRESS}ro`), title: 'Meniu', sameAs: `${ADDRESS}ro` },
      [`${ADDRESS}ro`]: { ...pageOf('bun venit'), title: 'Meniu' },
    });
    await run();
    expect(await shop.publicBodies()).toStrictEqual(['unu', 'acasă', 'bun venit']);
  });

  const NO_TEXTS: PageRead[] = [
    { state: 'missing' },
    { state: 'failed' },
    { state: 'moved', to: ADDRESS },
    { state: 'no text', links: [] },
  ];

  it.each(NO_TEXTS)('keeps its text when the other one is only this: $state', async (other) => {
    const { run, shop, states } = await reading({
      [ADDRESS]: pageOf('acasă', MENU, VIEW),
      [VIEW]: copyOf(MENU, 'pizza, ieftine'),
      [MENU]: other,
    });
    await run();
    expect(await shop.publicBodies()).toContain('pizza, ieftine');
    expect(await states()).toMatchObject({ '/meniu?sort=pret': 'read', '/meniu': other.state });
  });

  it('has its text again in the same reading in which the other one goes', async () => {
    const all = await reading({
      [ADDRESS]: pageOf('acasă', VIEW, MENU),
      [VIEW]: copyOf(MENU, 'pizza, ieftine'),
      [MENU]: ORIGINAL,
    });
    await all.run();
    expect(await all.shop.publicBodies()).not.toContain('pizza, ieftine');
    expect(await nextDay(all, { [MENU]: { state: 'missing' } })).toContain('pizza, ieftine');
  });

  it('leaves one of two that name each other', async () => {
    const [one, two] = [`${ADDRESS}a`, `${ADDRESS}b`];
    const { run, shop } = await reading({
      [ADDRESS]: pageOf('acasă', one, two),
      [one]: copyOf(two, 'prima'),
      [two]: copyOf(one, 'a doua'),
    });
    await run();
    expect(await shop.publicBodies()).toStrictEqual(['unu', 'acasă', 'prima']);
  });

  it('is not used when staff left the other one out, also when nothing leads there', async () => {
    const { run, shop } = await reading({
      [ADDRESS]: pageOf('acasă', `${ADDRESS}noutati`),
      [`${ADDRESS}noutati`]: copyOf(`${ADDRESS}blog/iarna`, 'iarnă'),
    });
    await shop.staff.website.save(SITE, 1, sampleWebsite({ leaveOut: ['/blog/*'] }));
    await run();
    expect(await shop.publicBodies()).not.toContain('iarnă');
  });
});
