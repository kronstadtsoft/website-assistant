import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

describe('a small page that would become a very large one', () => {
  it('has too many parts when it never closes what goes on in all of them', async () => {
    const open = Array.from({ length: 100 }, (_, index) => `<b id="${index}">`).join('');
    expect(await textOf(`<p>${open}${'<p>x</p>'.repeat(250)}`)).toMatch(/^x\n/u);
    expect(await textOf(`<p>${open}${'<p>x</p>'.repeat(400)}`)).toBe('too large');
  });

  it('has too many parts when each of them has very many attributes', async () => {
    const attributes = Array.from({ length: 5000 }, (_, index) => `a${index}`).join(' ');
    expect(await textOf(`<p><b ${attributes}>${'<p>x</p>'.repeat(20)}`)).toMatch(/^x\n/u);
    expect(await textOf(`<p><b ${attributes}>${'<p>x</p>'.repeat(5000)}`)).toBe('too large');
  });

  it('has too many parts when all of them are comments', async () => {
    expect(await textOf(`<p>Text.</p>${'<!-->'.repeat(40_000)}`)).toBe('too large');
  });

  it('is read when it only has long scripts', async () => {
    // Many shops send all that their scripts will show.
    const script = `<script>${'if (a < b) {}'.repeat(350_000)}</script>`;
    expect(await textOf(`<p>Text.</p>${script}`)).toBe('Text.');
  });

  it('has titles that are written again only as long as they are short', async () => {
    const title = `<th><img alt="${'a b '.repeat(150)}"></th><th><a href="tel:0722123456">Preț</a></th>`;
    const rows = '<tr><td>1</td><td>2</td></tr>'.repeat(124);
    const text = await textOf(`<table><tr>${title}</tr>${rows}</table>`);
    expect(text.match(/a b/gu)).toHaveLength(150);
    expect(text).toMatch(/\n- 1: 2$/u);
  });

  it('is too large when one title stands above very many cells', async () => {
    const titles = `<tr><th colspan="99">${'a'.repeat(900)}</th><th>b</th></tr>`;
    const row = `<tr>${'<td>1</td>'.repeat(99)}</tr>`;
    expect(await textOf(`<table>${titles}${row.repeat(20)}</table>`)).toBe('too large');
  });

  it('says what a link dials only once, however many links lie in it', async () => {
    const link = (index: number): string => `<a href="tel:07221234${index}">x<table><tr><td>`;
    const text = await textOf(Array.from({ length: 22 }, (_, index) => link(index + 10)).join(''));
    expect(text.match(/07221234/gu)).toHaveLength(1);
  });

  it('has its contacts found without looking at any letter again and again', async () => {
    const page = `<p>${'a'.repeat(150_000)}</p><footer>a@example.ro</footer>`;
    expect(await textOf(page, true)).toMatch(/^- a@example\.ro\n/u);
  });
});
