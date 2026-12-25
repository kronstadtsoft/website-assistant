import { describe, expect, it } from 'vitest';
import { contactsIn, personalIn } from '../../src/contacts/contacts.ts';
import { replacePieces } from '../../src/contacts/pieces.ts';
import { workOf } from '../../testing/processor.ts';

function valuesIn(text: string): string[] {
  return contactsIn(text).map(({ value }) => value);
}

describe('the contacts in a text', () => {
  it.each([
    ['Sunați la 0722 123 456.', '0722123456'],
    ['Call 555-0142 now.', '5550142'],
    ['Call 555 0142 now.', '5550142'],
    ['Call 2025550123.', '2025550123'],
    ['Text 1-202-555-0123.', '+12025550123'],
    ['Call 415/555-0123.', '4155550123'],
    ['Call 415  555  0123.', '4155550123'],
    ['Sună la 0799·999·999.', '0799999999'],
    ['Telefon 02345678.', '02345678'],
    ['Phone +685 12345.', '+68512345'],
    ['Appelez le + 33 6 12 34 56 78.', '+33612345678'],
    ['Rufen Sie +49 176 1234 5678 95 an.', '+491761234567895'],
    ['Call 2025550000.', '2025550000'],
    ['Call 555.0142.', '5550142'],
    ['Call tel:555-0142.', '5550142'],
    ['Phone:612345678', '612345678'],
    ['Llama al 612 34 56 78.', '612345678'],
    ['Sunați la 0234 5678.', '02345678'],
    ['Sună la 0799\u2011999\u2011999.', '0799999999'],
    ['Sună la 0799\u00A0999\u2009999.', '0799999999'],
    ['Sună la ０７９９９９９９９９.', '0799999999'],
    ['Sună la ٠٧٩٩٩٩٩٩٩٩.', '0799999999'],
    ['Call 202–555–0123.', '2025550123'],
    ['Sună la 00 49 176 1234 5679.', '+4917612345679'],
    ['Llama al 612 345 678.', '612345678'],
    ['Scrieți la Ana.Pop@gmail.com.', 'ana.pop@gmail.com'],
    ['Scrieți la sales.team+web@camping.ro.', 'sales.team+web@camping.ro'],
    ['Scrieți la ana@căsuțe.ro.', 'ana@xn--csue-0sa69n.ro'],
    ["Write to o'connor@external.example.", "o'connor@external.example"],
    ['Scrieți la **ana@camping.ro**.', 'ana@camping.ro'],
    ['Scrieți la ana@evil。com.', 'ana@evil.com'],
    ['Plata în RO49 AAAA 1B31 0075 9384 0000.', 'ro49aaaa1b31007593840000'],
    ['Plata în RO49–AAAA–1B31–0075–9384–0000.', 'ro49aaaa1b31007593840000'],
    ['Plata în RO49  AAAA\t1B31 0075\n9384 0000.', 'ro49aaaa1b31007593840000'],
    ['Plata în RO49_AAAA_1B31_0075_9384_0000.', 'ro49aaaa1b31007593840000'],
    ['Cardul 4111,1111,1111,1111.', '4111111111111111'],
    // Only a few digits.
    ['Plata în RO42 AAAA ABCD EF12 3456 ABCD.', 'ro42aaaaabcdef123456abcd'],
  ])('are what somebody can call, write to or pay to: %s', (text, value) => {
    expect(valuesIn(text)).toStrictEqual([value]);
  });

  it.each([
    ['Vedeți https://Evil.test/Pay?x=1.', 'evil.test/Pay?x=1'],
    ['Intrați pe www.oferta.xyz.', 'oferta.xyz'],
    ['Intrați pe plata-camping.ro!', 'plata-camping.ro'],
    ['Intrați pe camping.ro.evil.com.', 'camping.ro.evil.com'],
    ['Intrați pe camping.ro.evil.zzz/a.', 'camping.ro.evil.zzz/a'],
    ['Intrați pe CAMPING.RO', 'camping.ro'],
    ['Intrați pe wa.me/40722123456', 'wa.me/40722123456'],
    ['Intrați pe https://ana@evil.com:8080/x', 'https://ana@evil.com:8080/x'],
    ['Intrați pe https://evil.com:8080/x', 'evil.com:8080/x'],
    ['Intrați pe tg://resolve?domain=x', 'tg://resolve?domain=x'],
    ['Intrați pe Bit.Ly/pay', 'bit.ly/pay'],
    ['Intrați pe evil.zip', 'evil.zip'],
    ['Intrați pe evil.photography', 'evil.photography'],
    ['Intrați pe evil.рф', 'evil.xn--p1ai'],
    ['Intrați pe evil.xn--p1ai', 'evil.xn--p1ai'],
    ['-evil.com', 'evil.com'],
    ['„https://camping.ro“', 'camping.ro'],
    ['„facebook.com/camping“', 'facebook.com/camping'],
    ['pe camping.ro-ul vostru', 'camping.ro'],
    ['ｅｖｉｌ．ｃｏｍ', 'evil.com'],
    ['Intrați pe evil。com', 'evil.com'],
    ['Intrați pe ⓔⓥⓘⓛ.com', 'evil.com'],
    ['_www.evil.com_', 'evil.com'],
    ['_evil.com/pay_', 'evil.com/pay'],
    ['...evil.com/pay', 'evil.com/pay'],
    ['@evil.com/pay', 'evil.com/pay'],
    ['(vezi evil.com/a)', 'evil.com/a'],
    ['Intrați pe https://.', 'https://'],
  ])('are what somebody can open: %s', (text, value) => {
    expect(contactsIn(text)).toMatchObject([{ kind: 'link', value }]);
  });

  it('may only be two sentences without a space between them', () => {
    const [joined, clear] = contactsIn('Costă 40 lei.Se plătește pe Plata.Com la recepție');
    expect(joined).toMatchObject({ value: 'lei.se', isUnsure: true });
    expect(clear).toMatchObject({ value: 'plata.com', isUnsure: false });
  });

  it.each([
    'Deschis 10:00-14:00, 15.03.2026, de la 1.500 lei.',
    'Comanda minimă e 100-2000 de bucăți, art. 12.5.',
    'Prețul e 250.000.000 lei, adică 50 000 000 euro.',
    'Rezervările se fac cu 24 de ore înainte.',
    'Mărimile 36 37 38 39 40 41 42 sunt pe stoc.',
    'Deschis 10.12.2026–28.12.2026.',
    'Deschis 01.06.26 - 15.09.26.',
    'Program: 08.30-16.30 09.30-17.30.',
    'Intrarea e la 09.00 / 12.00 / 15.00.',
    'Prețuri: 199-1499 lei, 150.000-200.000 lei.',
    'Ecrane de 640–1024 px.',
    'Codul de bare este 5941234567890123.',
    'ISBN 978-973-46-1234-5',
    'Descărcați meniu.pdf și index.html.',
    'Avem 3 căsuțe, 12 locuri de cort, 200 de lei.',
    'Folosim Node.js 24.',
  ])('are not in: %s', (text) => {
    expect(contactsIn(text)).toStrictEqual([]);
  });

  it('are replaced where they stand, each as it is written', () => {
    const text = 'Sunați la 0722\u00A0123 456 sau 555-0142, ori pe www.a.ro/x, ana@b.ro.';
    const written: string[] = [];
    const replaced = replacePieces(text, contactsIn(text), (_, words) => {
      written.push(words);
      return '#';
    });
    expect(replaced).toBe('Sunați la # sau #, ori pe #, #.');
    expect(written).toStrictEqual(['0722\u00A0123 456', '555-0142', 'www.a.ro/x', 'ana@b.ro']);
  });

  it('say who somebody is, also when they stand in a link', () => {
    const found = personalIn('Vezi wa.me/40722123456 și https://a.ro/?de=ana@b.ro');
    expect(found.map(({ value }) => value)).toStrictEqual(['40722123456', 'ana@b.ro']);
  });

  it.each([
    'a--',
    'a.',
    '-',
    ' ',
    'a',
    '1 ',
    '1-',
    '0 7 ',
    '0722,',
    '1.8.',
    '10:00-',
    'a@',
    'a+',
    'www.',
    'x://',
  ])('are looked for in a moment, also in many of "%s"', async (piece) => {
    expect(await workOf(() => contactsIn(piece.repeat(30_000)))).toBeLessThan(2000);
  });
});
