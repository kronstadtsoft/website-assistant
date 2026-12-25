import { describe, expect, it } from 'vitest';
import { partsIn, textOf, websiteOf } from './website.ts';

describe('the title of a page', () => {
  it.each([
    [
      '<title>Livrare și retur | Magazin</title><h1>Livrare și retur</h1><p>Text.</p>',
      'Livrare și retur',
    ],
    ['<title>Program de sărbători 2026</title><h1>Program</h1>', 'Program de sărbători 2026'],
    ['<title>Contact - Clinica</title><h1>Clinica Zâmbet</h1><p>Text.</p>', 'Contact - Clinica'],
    [
      '<title>Implant | Clinica</title><header><h1>Clinica</h1></header><p>Text.</p>',
      'Implant | Clinica',
    ],
    [
      '<title>Livrare: gratuită peste 200 lei</title><h1>Livrare</h1><p>Text.</p>',
      'Livrare: gratuită peste 200 lei',
    ],
    [
      '<title>Livrare - gratuită peste 200 lei</title><h1>Livrare</h1><p>Text.</p>',
      'Livrare - gratuită peste 200 lei',
    ],
    ['<title>Livrare | Studio 54</title><h1>Livrare</h1><p>Text.</p>', 'Livrare'],
    ['<title>Livrare | Atelierul Lin</title><h1>LIVRARE</h1><p>Text.</p>', 'LIVRARE'],
    [
      '<title>Contact | Atelierul Lin</title><h1>Atelierul Lin</h1><p>Text.</p>',
      'Contact | Atelierul Lin',
    ],
    ['<title>Pre-order Guide</title><h1>Pre</h1><p>Text.</p>', 'Pre-order Guide'],
    ['<title>Co-working</title><h1>Working</h1><p>Text.</p>', 'Co-working'],
    ['<title>Oferte</title><h1 hidden>Reduceri</h1><p>Text.</p>', 'Oferte'],
    ['<h1>Contact</h1><p>Text.</p>', 'Contact'],
    ['<svg><title>Săgeată</title></svg><p>Text.</p>', ''],
  ])('of %s', async (html, title) => {
    const { read } = await websiteOf({ '/page': html });
    expect(await read('/page')).toMatchObject({ state: 'read', title });
  });

  it('is not written again above the text, unless there is nothing else', async () => {
    expect(await textOf('<h1>Contact</h1><p>Text.</p>')).toBe('Text.');
    expect(await textOf('<h1>Închis până luni</h1>')).toBe('# Închis până luni');
  });

  it('is not one of several headings of the same level', async () => {
    const page = '<h1>Adulți</h1><p>50 lei</p><h1>Copii</h1><p>10 lei</p>';
    expect(await partsIn(page)).toStrictEqual(['Adulți: 50 lei', 'Copii: 10 lei']);
  });

  it('stays where it is the name of a part further below', async () => {
    const page =
      '<title>Brașov</title><h2>Sibiu</h2><p>Închis.</p><h2>Brașov</h2><p>Deschis zilnic.</p>';
    expect(await textOf(page)).toBe('## Sibiu\n\nÎnchis.\n\n## Brașov\n\nDeschis zilnic.');
  });
});
