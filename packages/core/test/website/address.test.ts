import { describe, expect, it } from 'vitest';
import {
  isLeftOut,
  originalOf,
  pageAddress,
  pagesUnder,
  pathOf,
  RANK,
  ruleFor,
  ruleIn,
  webAddress,
  websiteIn,
} from '../../src/website/address.ts';
import { workOf } from '../../testing/processor.ts';

const SHOP = 'https://www.shop.ro/';
// Written out in an address, a scan for secrets takes it for a real password.
const INVENTED = 'secret';

function under(address: string, ...links: string[]): string[] {
  return pagesUnder(address, links, RANK.far).map(({ url }) => url);
}

describe('the address of a page', () => {
  it.each([
    ['https://shop.ro/meniu#pizza', 'https://shop.ro/meniu'],
    ['http://shop.ro/meniu', 'https://shop.ro/meniu'],
    ['HTTPS://Shop.ro', 'https://shop.ro/'],
    ['https://shop.ro/meniu?utm_source=x&page=2&fbclid=y', 'https://shop.ro/meniu?page=2'],
    ['https://shop.ro/meniu?gclid=y', 'https://shop.ro/meniu'],
    ['https://shop.ro/?s', 'https://shop.ro/?s'],
    ['https://shop.ro/băuturi', 'https://shop.ro/b%C4%83uturi'],
    ['http://localhost:4400/meniu', 'http://localhost:4400/meniu'],
    ['https://shop.ro/a*b?c=*', 'https://shop.ro/a%2Ab?c=%2A'],
    ['https://shop.ro/b%c4%83uturi', 'https://shop.ro/b%C4%83uturi'],
    ['https://shop.ro/m%65niu%2dnou%3Fa%25', 'https://shop.ro/meniu-nou%3Fa%25'],
  ])('%s is %s', (link, address) => {
    expect(pageAddress(link)).toBe(address);
  });

  it.each([
    'mailto:a@shop.ro',
    'tel:+40700000011',
    'ftp://shop.ro/a',
    'blob:https://shop.ro/a',
    '/meniu',
    `https://ana:${INVENTED}@shop.ro/`,
    `https://shop.ro/${'a'.repeat(1000)}`,
  ])('is nothing for %s', (link) => {
    expect(pageAddress(link)).toBeNull();
  });
});

describe('a very long link', () => {
  it('leads nowhere, and costs nothing', async () => {
    const names = Array.from({ length: 40_000 }, (_, index) => `utm_${index}`);
    const work = await workOf(() => expect(pageAddress(`${SHOP}?${names.join('&')}`)).toBeNull());
    expect(work).toBeLessThan(100);
  });
});

describe('the pages of a website', () => {
  it('are on the same host, with and without www, each once', () => {
    expect(
      under(
        SHOP,
        'https://shop.ro/a',
        'http://www.shop.ro/a#b',
        'https://www.shop.ro/a',
        'https://blog.shop.ro/a',
        'https://shop.ro.example.com/a',
        'https://shop.ro:8443/a',
      ),
    ).toStrictEqual(['https://shop.ro/a', 'https://www.shop.ro/a']);
  });

  it.each(['https://shop.ro/ro', 'https://shop.ro/ro/', 'https://shop.ro/ro/index.html?x=1'])(
    'lie beside or under %s',
    (address) => {
      const inside = ['https://shop.ro/ro', 'https://shop.ro/ro/', 'https://shop.ro/ro/a/b'];
      const outside = ['https://shop.ro/', 'https://shop.ro/rom', 'https://shop.ro/en/ro/'];
      expect(under(address, ...inside, ...outside)).toStrictEqual(inside);
    },
  );

  it('lie under a folder with a dot in its name too', () => {
    const inside = 'https://shop.ro/v2.0/meniu';
    expect(under('https://shop.ro/v2.0', inside, 'https://shop.ro/meniu')).toStrictEqual([inside]);
  });

  it('are no pictures and no code', () => {
    const files = ['a.jpg', 'a.PNG', 'fonts/a.woff2', 'feed.xml', 'a.js', 'a.zip'];
    expect(under(SHOP, ...files.map((file) => `${SHOP}${file}`))).toStrictEqual([]);
  });

  it('come last when they are files or one of many views', () => {
    const links = ['meniu', 'meniu.html', 'v2.0', 'preturi.pdf', 'lista?page=2'];
    const pages = pagesUnder(
      SHOP,
      links.map((link) => `${SHOP}${link}`),
      RANK.near,
    );
    expect(pages.map(({ rank }) => rank)).toStrictEqual([1, 1, 1, 3, 3]);
  });

  it('begin with the start page, whatever it looks like', () => {
    const start = `${SHOP}start.pdf?lang=ro`;
    expect(pagesUnder(start, [start], RANK.start)).toStrictEqual([{ url: start, rank: 0 }]);
  });
});

describe('the path of a page', () => {
  it.each([
    ['https://shop.ro', '/'],
    ['https://shop.ro/meniu', '/meniu/'],
    ['https://shop.ro/meniu/', '/meniu/'],
    ['https://shop.ro/p?id=5', '/p/?id=5'],
    ['https://shop.ro/p/?id=5', '/p/?id=5'],
    ['https://shop.ro/p?id=a/b', '/p/?id=a/b'],
  ])('of %s is %s', (address, path) => {
    expect(pathOf(address)).toBe(path);
  });
});

describe('where a link leads', () => {
  it.each([
    // The page is the same without it, but some websites answer only to the whole address.
    ['/meniu?utm_source=x&_ga=1', 'https://shop.ro/meniu?utm_source=x&_ga=1'],
    ['b?q=%c8%99*', 'https://shop.ro/b?q=%c8%99*'],
    ['http://shop.ro/a#sus', 'https://shop.ro/a'],
    [`/${'a'.repeat(1500)}`, `https://shop.ro/${'a'.repeat(1500)}`],
  ])('is not changed: %s', (link, address) => {
    expect(webAddress(link, 'https://shop.ro/')).toBe(address);
  });

  it.each([
    '',
    ' ',
    'mailto:a@shop.ro',
    `https://ana:${INVENTED}@shop.ro/`,
    'blob:https://shop.ro/a',
  ])('is nowhere for "%s"', (link) => {
    expect(webAddress(link, 'https://shop.ro/')).toBeNull();
  });
});

describe('the page that another one names as its original', () => {
  const menu = `${SHOP}meniu`;

  it('has the address that all pages have', () => {
    expect(originalOf(`${menu}?sort=pret`, `${menu}?utm_source=x`, SHOP)).toBe(menu);
    expect(originalOf(menu, null, SHOP)).toBeNull();
  });

  it.each([
    ['itself', menu],
    ['itself in another form', `http://shop.ro/meniu/?utm_source=x#sus`],
    ['the start page', SHOP],
    ['the start page in another form', 'https://shop.ro?gclid=y'],
    ['another website', 'https://other.example.com/meniu'],
    ['nothing', '/a'],
  ])('is none when that is %s', (_, other) => {
    expect(originalOf(menu, other, SHOP)).toBeNull();
  });

  it('is none when that is where the website begins', () => {
    const start = 'https://shop.ro/ro';
    expect(originalOf('https://shop.ro/ro/meniu', 'https://shop.ro/ro/', start)).toBeNull();
  });
});

describe('the address of a website', () => {
  it('is written as those of its pages', () => {
    expect(websiteIn(' http://Shop.ro/ro/?utm_source=x#sus ')).toBe('https://shop.ro/ro/');
  });

  it.each([
    'shop.ro',
    'https://',
    'https://shop.ro/sigla.png',
    `https://shop.ro/${'a'.repeat(500)}`,
    // Three letters for each one, as soon as it is an address.
    `https://shop.ro/${'ă'.repeat(200)}`,
  ])('is nothing for %s', (text) => {
    expect(websiteIn(text)).toBeNull();
  });
});

describe('a rule about pages', () => {
  it.each([
    [' /blog/* ', '/blog/*'],
    ['/meniu/', '/meniu'],
    ['/', '/'],
    ['/băuturi', '/b%C4%83uturi'],
    ['/p?id=5', '/p?id=5'],
    ['/p/?id=5', '/p?id=5'],
    ['/p?id=5&utm_source=x', '/p?id=5'],
    ['/*', '/*'],
    ['/p?*', '/p?*'],
    ['/p?', '/p'],
    ['/a/../b', '/b'],
    // What stands behind the question mark is kept as the address has it, also a slash.
    ['/p?dir=summer/', '/p?dir=summer/'],
    ['/p/?dir=summer/*', '/p?dir=summer/*'],
  ])('%s is %s', (typed, rule) => {
    expect(ruleIn(typed)).toBe(rule);
  });

  it.each([
    '',
    'blog',
    '*',
    '/a*b',
    '/a**',
    '//other.example.com/a',
    String.raw`/\other.example.com`,
    'https://shop.ro/a',
    `/${'ă'.repeat(200)}`,
  ])('is nothing for "%s"', (typed) => {
    expect(ruleIn(typed)).toBeNull();
  });

  it.each([
    ['/cos', '/cos'],
    ['https://shop.ro/ro/cos/', '/ro/cos'],
    ['http://www.shop.ro/ro/blog/*', '/ro/blog/*'],
    ['https://shop.ro/ro/cos?*', '/ro/cos?*'],
    ['https://shop.ro/ro/cos/?*', '/ro/cos?*'],
    ['https://shop.ro/ro/cos?dir=vara/', '/ro/cos?dir=vara/'],
    ['https://shop.ro/en/cos', null],
    ['https://other.example.com/ro/cos', null],
    [`https://ana:${INVENTED}@shop.ro/ro/a`, null],
    ['https://', null],
  ])('can be a whole address of the website: %s is %s', (typed, rule) => {
    expect(ruleFor('https://shop.ro/ro/', typed)).toBe(rule);
  });

  it.each([
    ['/meniu?*', 'https://shop.ro/meniu/?pagina=2', true],
    ['/meniu?*', 'https://shop.ro/meniu', false],
    ['/meniu', 'https://shop.ro/meniu/', true],
    ['/meniu/', 'https://shop.ro/meniu', true],
    ['/meniu', 'https://shop.ro/meniu/pizza', false],
    ['/meniu', 'https://shop.ro/meniu?page=2', false],
    ['/meniu?page=2', 'https://shop.ro/meniu/?page=2', true],
    ['/meniu/*', 'https://shop.ro/meniu', true],
    ['/meniu/*', 'https://shop.ro/meniu?page=2', true],
    ['/meniu/*', 'https://shop.ro/meniuri', false],
    ['/meniu*', 'https://shop.ro/meniuri', true],
    ['/meniu?page=*', 'https://shop.ro/meniu/?page=2', true],
    ['/*', 'https://shop.ro/', true],
  ])('%s leaves out %s: %s', (rule, url, isOut) => {
    expect(isLeftOut(['/altceva', rule], url)).toBe(isOut);
  });
});
