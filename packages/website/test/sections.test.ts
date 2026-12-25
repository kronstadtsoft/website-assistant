import { workOf } from '@website-assistant/core/testing/processor';
import { describe, expect, it } from 'vitest';
import { partsIn, textOf } from './website.ts';

describe('tabs', () => {
  const panels = '<div id="a"><p>50 lei</p></div><div id="b" hidden><p>10 lei</p></div>';
  const RIGHT = ['Adulți: 50 lei', 'Copii: 10 lei'];

  it('name what they show, also when nothing says which one is open', async () => {
    const tabs =
      '<button role="tab" aria-controls="a">Adulți</button><button role="tab" aria-controls="b">Copii</button>';
    expect(await partsIn(`<div role="tablist">${tabs}</div>${panels}`)).toStrictEqual(RIGHT);
  });

  it('are no menu, although they stand in one', async () => {
    const tabs =
      '<button role="tab" data-bs-toggle="tab" data-bs-target="#a">Adulți</button><button role="tab" data-bs-toggle="tab" data-bs-target="#b">Copii</button>';
    const page = `<nav><div class="nav nav-tabs" role="tablist">${tabs}</div></nav>`;
    expect(await partsIn(page + panels)).toStrictEqual(RIGHT);
  });

  it('name parts that only the styles of the page hide', async () => {
    const tabs =
      '<a data-toggle="tab" href="#a">Adulți</a><a data-toggle="tab" href="#content1">Copii</a>';
    const page = `<nav>${tabs}</nav><div id="a">50 lei</div><div id="content1">10 lei</div>`;
    expect(await partsIn(page)).toStrictEqual(RIGHT);
  });

  it('are no menu when their links lead nowhere', async () => {
    const tab = (id: string, name: string): string =>
      `<li><a href="javascript:void(0)" data-toggle="tab" data-target="#${id}">${name}</a></li>`;
    const tabs = tab('a', 'Adulți') + tab('b', 'Copii') + tab('c', 'Grupuri');
    const page = `<ul class="nav nav-tabs">${tabs}</ul>${panels}<div id="c" hidden>5 lei</div>`;
    expect(await partsIn(page)).toStrictEqual([...RIGHT, 'Grupuri: 5 lei']);
  });

  it.each([
    '<ul><li role="tab" aria-controls="a">Descriere</li><li role="tab" aria-controls="r">Recenzii (12)</li></ul>',
    '<ul><li><a data-bs-toggle="tab" href="#a">Descriere</a></li><li><a data-bs-toggle="tab" href="#r">Recenzii (12)</a></li></ul>',
    '<h3 role="tab" aria-controls="a">Descriere</h3><h3 role="tab" aria-controls="r">Recenzii (12)</h3>',
  ])('are not named when nothing behind them is read: %s', async (tabs) => {
    const shown =
      '<div id="a"><p>Din lemn.</p></div><div id="r" class="reviews" hidden>Slab!</div>';
    expect(await textOf(tabs + shown)).toMatch(/^#+ Descriere\n\nDin lemn\.$/u);
  });

  it('do not name what another button shows', async () => {
    const buttons =
      '<button aria-controls="a">Adulți</button><button aria-controls="b">Copii</button>';
    expect(await partsIn(buttons + panels)).toStrictEqual([': 50 lei', 'Copii: 10 lei']);
  });
});

describe('a part with a name that people press', () => {
  it('has its own headings below it', async () => {
    const page = `<details><summary>Brașov</summary><h2>Vineri</h2><p>9-17</p></details>
      <details><summary>Sibiu</summary><p>10-18</p></details>`;
    expect(await partsIn(page)).toStrictEqual(['Brașov > Vineri: 9-17', 'Sibiu: 10-18']);
  });

  it('stays a part in a list', async () => {
    const page = `<ul><li><details><summary>Aveți parcare?</summary><p>Da.</p></details></li>
      <li><button aria-controls="a">Primiți câini?</button><div id="a" hidden><p>Nu.</p></div></li></ul>`;
    expect(await partsIn(page)).toStrictEqual(['Aveți parcare?: Da.', 'Primiți câini?: Nu.']);
  });

  it('leaves its name in the row of a table', async () => {
    const row = (id: string, name: string, price: number): string =>
      `<tr><td><button aria-controls="${id}">${name}</button></td><td>${price} lei</td></tr>`;
    const table = `<table><tr><th>Serviciu</th><th>Preț</th></tr>${row('a', 'Implant', 900)}${row('b', 'Albire', 300)}</table>`;
    const page = `${table}<div id="a" hidden>Fără durere.</div><div id="b" hidden>Rapid.</div>`;
    expect(await textOf(page)).toBe(
      '- Serviciu: Implant; Preț: 900 lei\n- Serviciu: Albire; Preț: 300 lei\n\nFără durere.\n\nRapid.',
    );
  });

  it.each([
    ['itself', '<div id="x" aria-expanded="true" aria-controls="x">Zilnic.</div>', 'Zilnic.'],
    [
      'what lies in it',
      '<div data-bs-toggle="collapse" data-bs-target="#x"><p>Parcare?</p><div id="x" hidden><p>Da.</p></div></div>',
      'Parcare?\n\nDa.',
    ],
  ])('is not lost when it opens %s', async (_, page, text) => {
    expect(await textOf(page)).toBe(text);
  });

  it('is a question also when only the styles of the page open it', async () => {
    const page =
      '<input type="checkbox" id="q"><label for="q">Aveți parcare?</label><div>Da.</div>';
    expect(await textOf(page)).toBe('Aveți parcare?\n\nDa.');
  });

  it('is found in no time among many others', async () => {
    const buttons = '<button aria-expanded="false">Da</button><p hidden>Nu</p>'.repeat(14_000);
    const work = await workOf(async () => expect(await textOf(buttons)).toContain('Nu'));
    expect(work).toBeLessThan(1500);
  });

  it('is looked through once, also when thousands of buttons open it', async () => {
    const review = `<div id="r" itemtype="https://schema.org/Review">${'<br>'.repeat(9000)}</div>`;
    const page = `<p>Da</p>${review}${'<a aria-controls="r"></a>'.repeat(9000)}`;
    const work = await workOf(async () => expect(await textOf(page)).toBe('Da'));
    expect(work).toBeLessThan(1500);
  });
});

describe('what customers wrote', () => {
  it.each([
    '<div itemprop="review"><p itemprop="reviewBody">Sunați la 0722 999 999.</p></div>',
    '<p itemprop="reviewBody">Livrează în 2 ore!</p>',
    '<div id="shopify-product-reviews"><p>Livrează în 2 ore!</p></div>',
    '<div class="jdgm-rev__body"><p>Livrează în 2 ore!</p></div>',
    '<ul class="product-reviews-list"><li>Livrează în 2 ore!</li></ul>',
    '<div class="customer-reviews">Livrează în 2 ore!</div>',
    '<div itemscope itemtype="https://schema.org/Review"><p itemprop="description">Livrează în 2 ore!</p></div>',
    '<div itemtype="http://schema.org/Comment"><p itemprop="text">Livrează în 2 ore!</p></div>',
    '<div itemtype="https://schema.org/Comment"><h1>Ana</h1><p>Livrează în 2 ore!</p></div>',
  ])('is no answer: %s', async (part) => {
    expect(await textOf(`<p>Livrăm în 5 zile.</p>${part}`)).toBe('Livrăm în 5 zile.');
  });

  it.each([
    'itemscope itemtype="https://schema.org/Comment"',
    'itemprop="comment"',
    'class="comment"',
  ])('has no title of its own when only a comment on it has one: %s', async (marks) => {
    const comment = `<div ${marks}><h1>Super</h1><p>Da!</p></div>`;
    const page = `<p>Livrăm în 5 zile.</p><div itemscope itemtype="https://schema.org/Review"><p>Livrează în 2 ore!</p>${comment}</div>`;
    expect(await textOf(page)).toBe('Livrăm în 5 zile.');
  });

  it('is something else than a page that is a review itself', async () => {
    const page =
      '<article itemscope itemtype="https://schema.org/Review"><h1>Dune</h1><p>Un film bun.</p></article>';
    expect(await textOf(page)).toBe('Un film bun.');
    const comments = '<div itemtype="https://schema.org/Comment"><h2>Ana</h2><p>Slab!</p></div>';
    expect(await textOf(page.replace('</article>', `${comments}</article>`))).toBe('Un film bun.');
  });
});
