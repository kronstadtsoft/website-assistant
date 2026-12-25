import { describe, expect, it } from 'vitest';
import { mask } from '../../src/chat/mask.ts';

describe(mask, () => {
  it('says which kinds it found, each once', () => {
    const text = 'camping.ro/r?m=ana%40exemplu.test sau bob@exemplu.test, 0722 123 456';
    expect(mask(text).found).toStrictEqual(['email', 'phone']);
  });

  it.each([
    ['Sun de la 0722 123 456.', 'Sun de la [phone].'],
    ['+40 (722) 123-456', '[phone]'],
    ['tel:0722123456', 'tel:[phone]'],
    ['ana.pop+x@exemplu.test vă rog', '[email] vă rog'],
    ['Cardul 4111 1111 1111 1111', 'Cardul [card]'],
    ['Cardul 4111\n1111 1111\t1111', 'Cardul [card]'],
    ['Phone: 2025550123', 'Phone: [phone]'],
    ['Sună la 0\uFE0F\u20E37\uFE0F\u20E322 123 456', 'Sună la [phone]'],
    ['4111-1111-1111-1111', '[card]'],
    ['41111111 11111111', '[card]'],
    ['4111 1111 11111111', '[card]'],
    ['4111 1111 1111 11 11', '[card]'],
    ['CNP 1960101410019', 'CNP [cnp]'],
    ['RO49 AAAA 1B31 0075 9384 0000', '[iban]'],
    ['ro49aaaa1b31007593840000 e contul', '[iban] e contul'],
    ['RO49-AAAA-1B31-0075-9384-0000', '[iban]'],
    ['RO 49 AAAA 1B31 0075 9384 0000', '[iban]'],
    ['DE89 3704 0044 0532 0130 00 și RO49AAAA1B31007593840000', '[iban] și [iban]'],
    ['Cardul 4111 1111 1111 1111 123', 'Cardul [card] 123'],
    ['4111111111111111 12/27', '[card] 12/27'],
    ['CNP 1960101410019 2 copii', 'CNP [cnp] 2 copii'],
    ['0722-12-34-56 sau 0722  123 456', '[phone] sau [phone]'],
    ['Call me at 555-0142 or 612 345 678', 'Call me at [phone] or [phone]'],
    ['Numărul meu e 0722\u2011123\u2011456', 'Numărul meu e [phone]'],
    ['Mi teléfono es 91 555 12 34, o 21 123 45 67', 'Mi teléfono es [phone], o [phone]'],
    [
      'Văd https://camping.ro/r?tel=%2B40+722+123+456 bine?',
      'Văd https://camping.ro/[phone] bine?',
    ],
    ['camping.ro/r?m=ana%40exemplu.test&t=0722%20123%20456', 'camping.ro/[email][phone]'],
    ['https://camping.ro/r?tel=0722123456', 'https://camping.ro/[phone]'],
  ])('%s', (from, to) => {
    expect(mask(from).text).toBe(to);
  });

  it.each([
    'Costă 1.500 de lei în 2026?',
    'Comanda 1234567890123',
    'Între 10:00 și 18:00, 15.03.2026',
    'Codul 500123',
    'Aveți 0,5 kg?',
    'Seria RO12 BTRL',
    'Open 0800-1700, see https://camping.ro/preturi?an=2026&cort=mare%20tare',
    // Its check digits would be right.
    'A trip abroad of 14 nights or more includes 200 miles per night.',
  ])('leaves alone: %s', (text) => {
    expect(mask(text)).toStrictEqual({ text, found: [] });
  });
});
