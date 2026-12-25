import { describe, expect, it } from 'vitest';
import { createTrust, type Trust } from '../../src/answer/trust.ts';
import type { PublishedText } from '../../src/knowledge/text-store.ts';
import { UNCONFIRMED } from '../../src/shared/values.ts';
import { sampleText } from '../../testing/index.ts';

/** A site whose team, or whose website, says this. */
function trustIn(
  words: string,
  kind: 'text' | 'page' = 'text',
  others: PublishedText[] = [],
): Trust {
  return createTrust({ contacts: [], origins: ['https://www.camping.ro'] }, [
    sampleText(words, { kind }),
    ...others,
  ]);
}

describe('the trust in a contact', () => {
  it.each([
    'Sunați la 0722 123 456.',
    'Call 555-0142 now.',
    'Scrieți la ana@gmail.com.',
    'Plata în RO49 AAAA 1B31 0075 9384 0000.',
    'Vedeți https://evil.test/pay?x=1.',
    'Intrați pe camping.ro.evil.com.',
  ])('comes from the team and not from a page: %s', (words) => {
    expect(trustIn(words).strangerIn(words)).toBeNull();
    expect(trustIn(words, 'page').strangerIn(words)).not.toBeNull();
  });

  it('comes from the settings too', () => {
    const contacts = [
      { label: 'Telefon 0722 000 111', href: 'https://wa.me/40722123456' },
      { label: 'Mail', href: 'mailto:ana@gmail.com?subject=Salut' },
    ];
    const { strangerIn } = createTrust({ contacts, origins: [] }, []);
    expect(strangerIn('0722000111, wa.me/40722123456, ana@gmail.com')).toBeNull();
    expect(strangerIn('wa.me/40722999999')).toBe('wa.me/40722999999');
  });

  it('comes from every kind of link in the settings', () => {
    const contacts = [
      { label: 'Phone', href: 'tel:555-0142' },
      { label: 'Office', href: 'tel:2025550123' },
    ];
    const { strangerIn } = createTrust({ contacts, origins: [] }, []);
    expect(strangerIn('Call 555-0142 or (202) 555-0123.')).toBeNull();
  });

  it('comes for one address, and not for its whole domain, from the page that a text names', () => {
    const form = sampleText('Completați formularul.', {
      kind: 'text',
      url: 'https://forms.example/one',
    });
    const { strangerIn } = trustIn('', 'text', [form]);
    expect(strangerIn('Vezi forms.example/one.')).toBeNull();
    expect(strangerIn('Vezi forms.example/two.')).toBe('forms.example/two');
    expect(strangerIn('Scrie la ana@forms.example.')).toBe('ana@forms.example');
  });

  it.each([
    ['Sunați la 0722.123.456.', 'Telefon: +40722123456'],
    ['Sunați la 722 123 456.', 'Telefon: +40722123456'],
    ['Call 555-0142.', 'Phone: +1 202 555 0142'],
    ['Vedeți https://camping.ro/tarife și rezervari.camping.ro.', ''],
    ['Scrieți la contact@camping.ro sau la contact@rezervari.camping.ro.', ''],
    ['Sunați la 0722 123 456.', 'Telefon: +40 722 123 456'],
    ['Pagina facebook.com/camping.', 'Vezi https://www.facebook.com/camping?ref=1'],
    ['Pagina facebook.com/camping/.', 'Vezi facebook.com/camping'],
    ['Sunați la 0722 123 456 9-17.', 'Telefon: +40 722 123 456'],
    ['Chiamate lo 06 1234 5678.', 'Telefono: +39 06 1234 5678'],
    ['Sunați la +40 0722 123 456.', 'Telefon: +40 722 123 456'],
    ['Sunați la 0722 123 456.', 'Telefon: 0722\u200B 123 456'],
    ['Sunați la 0722 123 456.', 'Telefon: 0722 123 456 9-17'],
    ['Vedeți camping.ro/intra?apoi=https://camping.ro/tarife.', ''],
    ['Scrieți la info.shop@camping.ro sau la 2027@blog.shop.camping.ro.', ''],
    ['Scrieți la 0722123456@camping.ro.', 'Telefon: 0722 123 456'],
    ['Vedeți camping.ro/r?tel=%2B49+151+12345678.', 'Telefon: +49 151 12345678'],
    ['Vedeți camping.ro/r?tel=%2B40+-+722+123+456.', 'Telefon: +40 722 123 456'],
    ['Vedeți camping.ro/r?tel=%2B40+722123456.', 'Telefon: +40 722 123 456'],
    ['Vedeți camping.ro/cauta?q=Tel%3A+0722+123+456.', 'Telefon: 0722 123 456'],
    ['Vedeți https://camping.ro/info?q=/../a.', 'Vezi https://camping.ro/info?q=/../a'],
  ])('also holds for another form, and for what belongs to the site: %s', (said, words) => {
    expect(trustIn(words).strangerIn(said)).toBeNull();
  });

  it.each([
    // Another country has this number.
    ['Sunați la +44 722 123 456.', 'Telefon: 0722 123 456'],
    ['Sunați la +49 1722 123 456.', 'Telefon: 0722 123 456'],
    ['Sunați la 123456.7890.', 'Telefon: 0722 123 456'],
    ['Call 000-0001.', 'Phone: 0722 100 001'],
    ['Sunați la 022 123 456.', 'Telefon: 0722 123 456'],
    ['Sunați la 0722 123 4567.', 'Telefon: 0722 123 456'],
    ['Rufen Sie +49 30 12345678 an.', 'Telefon: +49 30 123456'],
    ['Sunați la 022 123 456.', 'Telefon: +40 722 123 456'],
    ['Vedeți https://0799999999@camping.ro.', ''],
    ['Vedeți https://camping.ro:8443.', ''],
    ['Vedeți tg://camping.ro.', ''],
    ['Vedeți camping.ro/0799999999.', ''],
    ['Vedeți https://0799999999.camping.ro.', ''],
    ['Vedeți https://suna.0799-999-999.camping.ro/tarife.', ''],
    ['Vedeți ro49aaaa1b31007593840000.camping.ro.', ''],
    ['Scrieți la suna-0799999999@camping.ro.', ''],
    ['Scrieți la RO49AAAA1B31007593840000@camping.ro.', ''],
    ['Scrieți la ana@0799999999.camping.ro.', ''],
    ['Vedeți https://camping.ro/0799999999/../info.', ''],
    ['Vedeți https://camping.ro/r?tel=0799%20999%C2%A0999.', ''],
    ['Vedeți https://camping.ro/r?tel=0799+999+999.', ''],
    ['Vedeți https://camping.ro/r?tel=%2B33+6+12+34+56+78.', ''],
    ['Vedeți https://camping.ro/+33-6-12-34-56-78.', ''],
    ['Vedeți https://camping.ro/contact/1/+33-6-12-34-56-78.', ''],
    ['Vedeți https://camping.ro/contact/1-+33-6-12-34-56-78.', ''],
    ['Vedeți https://camping.ro/contact/1.+44-20-7946-0958.', ''],
    ['Vedeți https://camping.ro/r?p=1-+33-6-12-34-56-78.', ''],
    ['Llame al 91 555 12 34.', ''],
    ['Call 415 555-0123.', 'Phone: +1 202 555-0123'],
    ['Call 44 722 123 456.', 'Telefon: 0722 123 456'],
    ['Call 900 129 900.', 'Price range: 99 900-129 900 €'],
    ['Rufen Sie +49 30 123456-7 an.', 'Tel. +49 30 123456 7 Days a Week'],
    ['Rufen Sie +49 30 123456-12 an.', 'Call +49 30 123456 12 hours a day.'],
    ['Sales +49 30 123456-12 Hours: 9-17', 'Tel. +49 30 123456'],
    ['Vedeți https://camping.ro/search/24%2F7++44+20+7946+0958.', ''],
    ['Call 1.800.555.0123 today.', 'Tel. +44 800 555 0123'],
    ['Call 00234 803 555 0123.', 'Tel. +1 803 555 0123'],
    ['Call 1 (800) 555-0123 today.', 'Tel. +44 800 555 0123'],
    ['Call 00 234 803 555 0123.', 'Tel. +1 803 555 0123'],
    ['Sales +49 30 123456-12 Hours of operation: 9-17', 'Tel. +49 30 123456'],
    ['Call 01 234 5917.', 'Call 07911 012345 9-17'],
    ['Why is https://camping.ro/search/+44+20+7946+0958 there?', ''],
    ['Vedeți https://camping.ro/r?tel=+33+6+12+34+56+78.', ''],
    ['Vedeți https://camping.ro/r?mesaj=la+612345678.', ''],
    ['Vedeți https://camping.ro/r?tel=+40+-+722+-+123+-+456.', ''],
    ['Vedeți https://camping.ro/r?tel=+33++1++31++59++94++70.', ''],
    ['Vedeți https://camping.ro/r?tel=+40722123456+33612345678.', 'Telefon: +40 722 123 456'],
    ['Vedeți https://camping.ro/#(WhatsApp)+33-6-12-34-56-78.', ''],
    ['Vedeți https://camping.ro/profil/user1+ana@gmail.com.', 'Scrie la ana@gmail.com.'],
    ['Vedeți https://camping.ro/o+ana@evil.com.', 'Scrieți la ana@evil.com'],
    ['Vedeți https://camping.ro/0799999999/../info.', 'Vezi https://camping.ro/info'],
    ['Vedeți https://camping.ro/a%2F0799999999/%2E%2e/info.', 'Vezi https://camping.ro/info'],
    ['Vedeți https://camping.ro/0799999999/．．/info.', 'Vezi https://camping.ro/info'],
    // One in the other, so many times that nobody could check them all.
    [`Vedeți ${'https://camping.ro/ă/'.repeat(16)}.`, ''],
    ["Scrieți la o'ana@gmail.com.", 'Scrieți la ana@gmail.com'],
    ['Vedeți camping.ro/#ana@evil.com.', ''],
    ['Vedeți https://camping.ro/a,https://evil.com.', ''],
    ['Plata pe pay.example.', 'Plata pe pay.example/transfer?to=us'],
    ['Intră pe evil.Shop.', ''],
    ['Vedeți https://evil.example?x=foo.camping.ro.', ''],
    ['Vedeți https://evil.com#x.camping.ro.', ''],
    ['Vedeți https://evil.com?@camping.ro.', ''],
    ['Vedeți https://camping.ro@evil.com.', ''],
    ['Vedeți camping.ro.evil.xyz.', ''],
    ['Vedeți altcamping.ro.', ''],
    ['Pagina facebook.com/altul.', 'Vezi facebook.com/camping'],
    ['Pagina facebook.com/camping-fals.', 'Vezi facebook.com/camping'],
    ['Pagina facebook.com/camping/altul.', 'Vezi facebook.com/camping'],
    ['Scrieți la bob@gmail.com.', 'Scrieți la ana@gmail.com'],
    ['Scrieți la ana@evilcamping.ro.', ''],
  ])('does not hold for what only looks like it: %s', (said, words) => {
    expect(trustIn(words).strangerIn(said)).not.toBeNull();
  });

  it('knows the domain on which the pages are', () => {
    const page = sampleText('', { kind: 'page', url: 'https://clinica.example/preturi' });
    expect(trustIn('', 'text', [page]).strangerIn('Vezi clinica.example/program.')).toBeNull();
  });

  it.each([
    ['București 010101 0268 41 12.34', '010101 0299 99 99.99'],
    ['01. 0268 41 12.34', '01. 0299 99 99.99'],
    ['Program 07-22 / 0268 41 12.34', 'Program 07-22 / 0299 99 99.99'],
    ['0268 41 12 34 9-17', '0299 99 99 99 9-17'],
  ])('finds the number of the team, whatever stands beside it: %s', (known, unknown) => {
    const { hidden, strangerIn } = trustIn('Telefon: 0268 411 234');
    expect(strangerIn(known)).toBeNull();
    expect(hidden(known)).toBe(known);
    expect(strangerIn(unknown)).not.toBeNull();
    expect(hidden(unknown)).toContain(UNCONFIRMED);
  });

  it.each([
    ['+34 612 345 678', 'Madrid 28001 612 345 678', '+99 612 345 678'],
    ['91 555 12 34', '08001 91 555 12 34', '+99 91 555 12 34'],
    ['91 555 12 34', 'Horario 09-20 / 91 555 12 34', '91 555 12 99'],
  ])('finds %s without a sign in "%s"', (team, known, unknown) => {
    const { hidden, strangerIn } = trustIn(`Tel. ${team}`);
    expect(hidden(known)).toBe(known);
    expect(strangerIn(unknown)).not.toBeNull();
  });

  it('does not take the hours of the team for an extension', () => {
    const { strangerIn } = trustIn('Zentrale: +49 30 123456 9 - 17 Uhr');
    expect(strangerIn('Zentrale: +49 30 123456')).toBeNull();
    expect(strangerIn('Vertrieb: +49 30 123456-9')).not.toBeNull();
  });

  it('puts a mark in place of the others', () => {
    const { hidden, strangerIn } = trustIn('Telefon: 0722 123 456');
    const words = 'Numărul vechi 0722 123 456 s-a schimbat în 0799 999 999.';
    expect(hidden(words)).toBe(`Numărul vechi 0722 123 456 s-a schimbat în ${UNCONFIRMED}.`);
    // Nobody should read that something was there.
    expect(strangerIn(`Sunați la ${UNCONFIRMED}.`)).toBe(UNCONFIRMED);
  });

  it('leaves two sentences of a page alone that only miss a space', () => {
    expect(trustIn('').hidden('Costă 40 lei.Se plătește.')).toBe('Costă 40 lei.Se plătește.');
  });

  it('names the texts that it comes from, but not for what the site always has', () => {
    const other = sampleText('Scrieți la ana@gmail.com', { textId: 'mail' });
    const { behind } = trustIn('Telefon: 0722 123 456', 'text', [other]);
    expect(behind('Scrieți la ana@gmail.com sau contact@camping.ro.')).toStrictEqual([other]);
    expect(behind('Suntem deschiși.')).toStrictEqual([]);
    const { behind: inLink } = trustIn('Telefon: 0722 123 456', 'text', [other]);
    expect(inLink('Vezi camping.ro/0722123456.')).toMatchObject([{ textId: 'a' }]);
  });
});
