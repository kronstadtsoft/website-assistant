import { workOf } from '@website-assistant/core/testing/processor';
import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

describe('the text of a page', () => {
  it('keeps headings, paragraphs and lists', async () => {
    const text = await textOf(`<main><h2>Livrare</h2><p>Livrăm în toată țara.
      </p><p>Prețul depinde de greutate:</p><ul><li>sub 5 kg: 20 lei</li><li>peste 5 kg: 35 lei</li></ul>
      <h3>Retur</h3><p>Aveți 14 zile.</p></main>`);
    expect(text).toBe(
      '## Livrare\n\nLivrăm în toată țara.\n\n' +
        'Prețul depinde de greutate:\n- sub 5 kg: 20 lei\n- peste 5 kg: 35 lei\n\n### Retur\n\nAveți 14 zile.',
    );
  });

  it('joins short lines that say little alone', async () => {
    const cards =
      '<div>Pizza Margherita</div><div>32 lei</div><div>Blat subțire, sos și mozzarella.</div>';
    expect(await textOf(`${cards}<div>Pizza Diavola</div><div>38 lei</div>`)).toBe(
      'Pizza Margherita\n32 lei\nBlat subțire, sos și mozzarella.\n\nPizza Diavola\n38 lei',
    );
  });

  it('keeps the names that are links, such as of products', async () => {
    const card = (name: string, price: number): string =>
      `<h3><a href="/${name}">${name}</a></h3><div>${price} lei</div>`;
    expect(await textOf(card('Pizza', 32) + card('Paste', 28))).toBe(
      '### Pizza\n\n32 lei\n\n### Paste\n\n28 lei',
    );
  });

  it('keeps a list in a list, and gives each part of a line its place', async () => {
    const list =
      '<ul><li>Pizza<ul><li>mică</li><li>mare</li></ul></li><li><div>Camera 10</div><div>150 lei</div></li></ul>';
    expect(await textOf(list)).toBe('Pizza\n- mică\n- mare\n- Camera 10, 150 lei');
  });

  it('keeps a heading with nothing below it, and whoever reads the text decides what it is', async () => {
    expect(await textOf('<h3>Implant dentar</h3><h3>Albire dentară</h3>')).toBe(
      '### Implant dentar\n\n### Albire dentară',
    );
  });

  it('says everything again that stands there twice, because it can be about something else', async () => {
    const hours = '<p>Deschis de luni până vineri, între orele 8 și 20.</p>';
    expect(await textOf(`<h2>Brașov</h2>${hours}<h2>Sibiu</h2>${hours}`)).toBe(
      '## Brașov\n\nDeschis de luni până vineri, între orele 8 și 20.\n\n' +
        '## Sibiu\n\nDeschis de luni până vineri, între orele 8 și 20.',
    );
  });

  it('does not end when a page has far too many parts in each other', async () => {
    expect(await textOf(`<p>Deschis.</p>${'<div>'.repeat(20_000)}Adânc`)).toBe('Deschis.');
  });

  it('is there in no time when one line has very many parts', async () => {
    const page = `<p>${'<b>a</b>'.repeat(25_000)}</p>`;
    const work = await workOf(async () => expect(await textOf(page)).toHaveLength(49_999));
    expect(work).toBeLessThan(1000);
  });
});

describe('words side by side', () => {
  it.each([
    ['a day and its hours', '<span>Luni</span><span>9:00 - 17:00</span>', 'Luni 9:00 - 17:00'],
    ['two words', '<span>Pizza</span><!-- --><span>mare</span>', 'Pizza mare'],
    ['two numbers', '<span>Camera 10</span><span>150 lei</span>', 'Camera 10 | 150 lei'],
    ['a large first letter', '<span>P</span><span>rima</span>', 'Prima'],
    ['an address', '<span>info</span><span>@example.ro</span>', 'info@example.ro'],
    ['words in one text', 'pro<b>gram</b>', 'program'],
    ['a number after a text', 'Camera 10<span>150 lei</span>', 'Camera 10 | 150 lei'],
    [
      'two numbers with a sign between them',
      '<span>10</span><i class="icon"></i><span>20</span>',
      '10 | 20',
    ],
    ['a number after a small one', '100 m<sup>2</sup>15 lei', '100 m2 | 15 lei'],
    ['numbers in two lines', '<span>12</span><span>34<br>56789</span>', '12 | 34\n56789'],
    ['words in two lines', '<span>Luni<br></span><span>închis</span>', 'Luni\nînchis'],
    ['one letter that is a word', 'Vitamina <b>C</b><b>forte</b>', 'Vitamina C forte'],
  ])('are read as %s', async (_, html, text) => {
    expect(await textOf(`<p>${html}</p>`)).toBe(text);
  });
});

describe('a picture', () => {
  it.each([
    ['that says something', '<p>Program</p><img alt="Luni închis">', 'Program\nLuni închis'],
    ['in a line', '<p>Cu bacșiș: <img alt="nu"></p>', 'Cu bacșiș: nu'],
    ['that only decorates', '<img role="Presentation" alt="Linie"><p>Text.</p>', 'Text.'],
    ['of a sign', '<p><span>09</span><img alt="\u2013"><span>17</span></p>', '09\u201317'],
    ['with its name below', '<img alt="Pizza"><h3>Pizza</h3><p>32 lei</p>', '### Pizza\n\n32 lei'],
    ['with its name beside it', '<p><img alt="Telefon"> <b>Telefon</b> 112</p>', 'Telefon 112'],
    ['that nobody described', '<p>Text.</p><img alt="IMG_2034.jpg"><img alt="">', 'Text.'],
    ['that is only there for the looks', '<p>Text.</p><img role="none" alt="Linie">', 'Text.'],
    ['on a page without any words', '<img alt="Clinica"><div id="root"></div>', 'no text'],
  ])('%s', async (_, html, text) => {
    expect(await textOf(html)).toBe(text);
  });
});
