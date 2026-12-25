import { workOf } from '@website-assistant/core/testing/processor';
import { describe, expect, it } from 'vitest';
import { partsIn, textOf } from './website.ts';

describe('what stands between two numbers or words', () => {
  it.each([
    ['a sign that is not for screen readers', '12<i aria-hidden="true">,</i>99 lei', '12,99 lei'],
    ['a sign with its own spaces', '9<i aria-hidden="true"> · </i>17', '9 · 17'],
    ['such a dash', '10<i aria-hidden="true">\u2013</i>17', '10\u201317'],
    ['a dash with spaces', '10 <i aria-hidden="true">\u2013</i> 17', '10 \u2013 17'],
    ['a dash between words', 'Luni<i aria-hidden="true">\u2013</i>Vineri', 'Luni\u2013Vineri'],
    ['a currency', '50<i aria-hidden="true">€</i>', '50 €'],
    ['a currency in front', '<i aria-hidden="true">£</i>50', '£50'],
    ['the sign of a button', 'Aveți parcare? <i aria-hidden="true">+</i>', 'Aveți parcare?'],
    ['the sign of a list', '<i aria-hidden="true">•</i> 5 camere', '5 camere'],
    ['a word that is not shown', '12<i style="display:none">x</i>99', '12 | 99'],
    ['the name of an icon', '10<i aria-hidden="true">home</i>17', '10 | 17'],
    ['an old price', 'Pizza<del>30 lei</del>mare', 'Pizza mare'],
    ['a menu', 'Deschis<nav>Meniu</nav>zilnic', 'Deschis\nzilnic'],
  ])('is read as it looks when it is %s', async (_, html, text) => {
    expect(await textOf(`<div>${html}</div>`)).toBe(text);
  });

  it.each([
    ['a place where a line may break', '1<wbr>000 lei', '1000 lei'],
    ['the hours of a day', 'Luni<span>9:00</span>', 'Luni 9:00'],
    ['the hours of a strong day', '<b>Luni</b>9:00', 'Luni 9:00'],
    ['a formula', 'H<sub>2</sub>O și m<sup>2</sup>', 'H2O și m2'],
    [
      'a word in brackets',
      '<span>Consultație (30 min)</span><span>150 lei</span>',
      'Consultație (30 min) 150 lei',
    ],
    ['two prices', '<span>100 €</span><span>200 €</span>', '100 € 200 €'],
    ['two sentences', '<span>Da.</span><span>Gratuit.</span>', 'Da. Gratuit.'],
    ['a name and what it says', '<span>Program:</span><span>non-stop</span>', 'Program: non-stop'],
    ['a day that is closed', '<b>Luni:</b><b>închis</b>', 'Luni: închis'],
    ['a price in pieces', '<span>12</span><span>,</span><span>99</span>', '12,99'],
    ['a price behind its sign', '<span>€</span><span>25</span>', '€25'],
    ['an address in pieces', '<span>a@firma.</span><span>ro</span>', 'a@firma.ro'],
    ['a picture without words', '10<img alt="">50', '10 | 50'],
  ])('is found by the letters around it: %s', async (_, html, text) => {
    expect(await textOf(`<p>${html}</p>`)).toBe(text);
  });

  it('is nothing in a number that a link dials', async () => {
    const link = '<a href="tel:0722123456"><b>0722</b>123456</a>';
    expect(await textOf(`<p>Telefon: ${link}</p>`)).toBe('Telefon: 0722 123456');
  });
});

describe('text that is written in lines', () => {
  it('keeps them', async () => {
    expect(await textOf('<pre>Luni   9-16\nMarți 10-17\n</pre>')).toBe('Luni 9-16\nMarți 10-17');
  });
});

describe('what a page styles', () => {
  it.each([
    ['<span style="text-decoration: line-through">100 lei</span> 75 lei', '75 lei'],
    ['<span style="color:red;text-decoration-line:line-through">100 lei</span> 75 lei', '75 lei'],
    ['<b style="--mobile-display: none; display: block">75 lei</b>', '75 lei'],
    ['<b style="--icon-visibility: hidden">75 lei</b>', '75 lei'],
    ['<b style="color: red; display:none !important">100 lei</b> 75 lei', '75 lei'],
  ])('counts when it says that something does not hold or is not there: %s', async (html, text) => {
    expect(await textOf(`<p>${html}</p>`)).toBe(text);
  });
});

describe('a picture that says the same as the words', () => {
  it('beside it is left out', async () => {
    expect(await textOf('<h3>Pizza</h3><img alt="Pizza"><p>32 lei</p>')).toBe(
      '### Pizza\n\n32 lei',
    );
  });

  it('in another part is an answer of its own', async () => {
    const page = '<h2>Parcare</h2><img alt="Da"><h2>Animale</h2><img alt="Da"><p>Sunați-ne.</p>';
    expect(await partsIn(page)).toStrictEqual(['Parcare: Da', 'Animale: Da / Sunați-ne.']);
    const prices =
      '<h2>Livrare</h2><p>15 lei</p><h2>Retur</h2><p>Costă</p><img alt="15 lei"><p>Oricând.</p>';
    expect(await partsIn(prices)).toStrictEqual([
      'Livrare: 15 lei',
      'Retur: Costă\n15 lei / Oricând.',
    ]);
  });

  it('is told once when there is one picture for each size of a screen', async () => {
    const both = '<figure><img alt="Terasa"></figure>'.repeat(2);
    expect(await textOf(`<p>Bun venit.</p>${both}`)).toBe('Bun venit.\n\nTerasa');
    expect(await textOf(`${both}<h3>Terasa</h3><p>30 de locuri.</p>`)).toBe(
      '### Terasa\n\n30 de locuri.',
    );
  });

  it('is told once in a row of pictures', async () => {
    const slides = ['Sala', 'Terasa', 'Sala'].map((alt) => `<li><img alt="${alt}"></li>`).join('');
    expect(await textOf(`<p>Bun venit.</p><ul>${slides}</ul>`)).toBe('Bun venit.\n\nSala\nTerasa');
  });

  it('is no text of a page that needs its scripts, also in a list', async () => {
    expect(await textOf('<ul><li><img alt="Clinica"></li></ul><div id="root"></div>')).toBe(
      'no text',
    );
  });

  it('is found in no time to have no name, however long its words are', async () => {
    const page = `<p>Text.</p><img alt="${'_'.repeat(50_000)}">`;
    const work = await workOf(async () => expect(await textOf(page)).toBe('Text.'));
    expect(work).toBeLessThan(500);
  });
});
