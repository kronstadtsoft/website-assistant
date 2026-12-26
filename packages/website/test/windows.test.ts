// Programs that open a window say of the page behind it that nobody sees it.
import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

const TEXT = 'Deschis zilnic, de luni până duminică, între 10 și 22.';
const PAGE = `<div aria-hidden="true"><p>${TEXT}</p></div>`;
const WINDOW = '<div role="dialog"><p>Folosim cookie-uri.</p></div>';

describe('a page behind an open window', () => {
  it.each([
    ['one about cookies', PAGE + WINDOW],
    ['one that lies deeper', `${PAGE}<div><div role="alertdialog"><p>Bun venit!</p></div></div>`],
    ['one of the browser', `${PAGE}<dialog open><p>Bun venit!</p></dialog>`],
    ['one that only says so', `${PAGE}<div aria-modal="true"><p>Bun venit!</p></div>`],
    ['one that says more than the page', `${PAGE}<p role="dialog">${'Cookie. '.repeat(50)}</p>`],
    ['one inside the same part as the page', `<div id="app">${PAGE}${WINDOW}</div>`],
    ['one on a page that is called a drawer', PAGE.replace('<div', '<div class="drawer"') + WINDOW],
  ])('is read, without the window: %s', async (_, page) => {
    expect(await textOf(page)).toBe(TEXT);
  });

  it('is read with all its sections, also when each of them is short', async () => {
    const sections = ['Orar', 'Livrare', 'Prețuri'].map(
      (name) => `<section aria-hidden="true"><p>${name}: ${TEXT}</p></section>`,
    );
    const bar = `<p>${'Livrare gratuită. '.repeat(6)}</p>`;
    const text = await textOf(bar + sections.join('') + WINDOW);
    expect(text.match(/Orar|Livrare:|Prețuri/gu)).toStrictEqual(['Orar', 'Livrare:', 'Prețuri']);
  });

  it('is read with its header and its footer', async () => {
    const [header, footer] = ['header', 'footer'].map(
      (tag) => `<${tag} aria-hidden="true"><p>Sună la ${tag}.</p></${tag}>`,
    );
    const text = await textOf(`${header}${PAGE}${footer}${WINDOW}`, true);
    expect(text).toContain('Sună la header.');
    expect(text).toContain('Sună la footer.');
  });

  it.each(['mini-cart', 'quick-view', 'modal fade', 'off-canvas'])(
    'is read without what is closed: %s',
    async (name) => {
      const closed = `<div class="${name}" aria-hidden="true"><p>Coșul este gol.</p></div>`;
      expect(await textOf(PAGE + closed + WINDOW)).toBe(TEXT);
      // Many websites keep their closed windows in the page, and only a style hides them.
      expect(await textOf(`<main><p>${TEXT}</p></main>${closed}${WINDOW}`)).toBe(TEXT);
    },
  );
});

describe('a short page beside a long menu', () => {
  const contact = '<h1>Contact</h1><p>Tel 0722 333 444, Str. Lungă 5.</p>';
  const entries = ['Pizza', 'Paste', 'Salate', 'Supe', 'Deserturi', 'Băuturi', 'Despre noi'];
  const links = entries.map((name) => `<li><a href="/${name}"><span>${name}</span></a></li>`);
  const menu = `<div class="drawer" aria-hidden="true"><ul>${links.join('').repeat(3)}</ul></div>`;

  it.each([
    ['behind the window', `<div aria-hidden="true">${contact}</div>`],
    ['that everybody sees', `<main>${contact}</main>`],
  ])('is read without the menu: a page %s', async (_, page) => {
    expect(await textOf(page + menu + WINDOW)).toBe('Tel 0722 333 444, Str. Lungă 5.');
  });

  it.each(['Pizza Regina 28 lei', 'Cum alegi blatul potrivit pentru o pizza de casă'])(
    'is read also when all its text is in links: %s',
    async (name) => {
      const card = `<article><a href="/a"><h2>${name}</h2></a></article>`;
      const cart = '<div aria-hidden="true"><p>Coșul este gol.</p></div>';
      const text = await textOf(`<div aria-hidden="true">${card}</div>${cart}${WINDOW}`);
      expect(text).toContain(name);
      expect(text).not.toContain('Coșul');
    },
  );
});

describe('a part that nobody sees', () => {
  it.each([
    ['there is no window', ''],
    ['the window is hidden', '<div role="dialog" hidden><p>Bun venit!</p></div>'],
    ['the window is behind something hidden', '<div hidden><p role="dialog">Bun venit!</p></div>'],
    ['the window is closed', '<dialog><p>Bun venit!</p></dialog>'],
  ])('stays out when %s', async (_, window) => {
    expect(await textOf(`<p>Sunați-ne.</p>${PAGE}${window}`)).toBe('Sunați-ne.');
  });
});
