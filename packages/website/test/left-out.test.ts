import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

const LONG =
  'Livrăm în toată țara, de luni până vineri, cu firma de curierat pe care o alegeți la comandă. '.repeat(
    3,
  );
const TEXT = LONG.trim();

describe('what is left out of a page', () => {
  it('is everything around its main part', async () => {
    const page = `<header>Antet</header><nav>Meniu</nav><main><p>${LONG}</p></main><footer>Subsol</footer>`;
    expect(await textOf(page)).toBe(TEXT);
  });

  it('is the same on a page without a main part', async () => {
    const menu =
      '<div class="top-menu"><a href="/a">Acasă</a><a href="/b">Servicii</a><a href="/c">Contact</a></div>';
    const page = `<header>Antet</header>${menu}<div><p>${LONG}</p></div><div id="footer">Subsol</div>`;
    expect(await textOf(page)).toBe(TEXT);
  });

  it('is a menu or a side of the main part itself', async () => {
    const path =
      '<ul class="breadcrumbs"><li><a href="/">Acasă</a></li><li><a href="/a">Servicii</a></li><li><a href="/b">Implant</a></li></ul>';
    const page = `<div role="main">${path}<p>${LONG}</p><div id="sidebar">Noutăți</div></div>`;
    expect(await textOf(page)).toBe(TEXT);
  });

  it('is what only its class calls the end of the page', async () => {
    const page = '<div><p>Deschis zilnic.</p></div><div class="site-footer dark">Subsol</div>';
    expect(await textOf(page)).toBe('Deschis zilnic.');
  });

  it.each([
    ['a notice about cookies', '<div class="cookie-banner"><p>Folosim cookie-uri.</p></div>'],
    ['a banner about cookies', '<div class="cookies-banner"><p>We use cookies.</p></div>'],
    ['the window of a cookie program', '<div class="cc-window"><p>We use cookies.</p></div>'],
    ['another one', '<div id="CybotCookiebotDialog"><p>We use cookies.</p></div>'],
    ['a third one', '<div id="truste-consent-track"><p>We use cookies.</p></div>'],
    ['a question for consent', '<div class="gdpr-consent-popup"><p>Sunteți de acord?</p></div>'],
    ['what visitors wrote', '<div id="comments"><article>Cel mai prost serviciu!</article></div>'],
    ['a comment', '<ol class="comment-list"><li class="comment">Nu recomand.</li></ol>'],
    ['a hidden part', '<div hidden><p>Eroare la trimitere.</p></div>'],
    ['the fields of a form', '<form><label>Nume</label><input><button>Trimite</button></form>'],
    ['the errors of a form', '<form><p class="field-error">Scrieți numele.</p></form>'],
    ['what a form answers', '<form><div role="alert">Lipsește numele.</div></form>'],
    [
      'what a shop answers',
      '<p class="cart-empty woocommerce-info" role="status">Coșul e gol.</p>',
    ],
    [
      'a link that jumps over the menu',
      '<a class="skip-link" href="#content">Sari la conținut</a>',
    ],
    ['such a link with spaces', '<a class="skip-link" href=" #x">Sari la conținut</a>'],
    [
      'an old part that a plain link names',
      '<a href="#old"></a><div id="old" style="display:none">Vechi</div>',
    ],
    [
      'a part that a hidden button opens',
      '<button hidden aria-controls="old">+</button><div id="old" hidden>Vechi</div>',
    ],
    [
      'a part that a button in a hidden part opens',
      '<div hidden><button aria-controls="old">+</button></div><div id="old" hidden>Vechi</div>',
    ],
    [
      'a script that follows a button',
      '<button aria-expanded="false">Mai mult</button><script>start()</script><style>p{}</style>',
    ],
    [
      'a script that a button names',
      '<button aria-controls="x">+</button><script id="x">start()</script>',
    ],
    ['the button of a menu', '<button aria-expanded="false">Meniu</button><nav>Acasă</nav>'],
    ['the button of an empty cart', '<button>Coș 0,00 lei</button>'],
    ['the button of a cart with a number', '<button>Coș 1 produs 0,00 lei</button>'],
    ['the button of a filter', '<button>0 - 100 lei</button>'],
    ['the button of a filter that begins with a word', '<button>De la 10 la 500 lei</button>'],
    ['the button of a filter with words', '<button>Filtrează: 10 lei - 500 lei</button>'],
    ['the button of a filter in dollars', '<button>Price: $10 to $50</button>'],
    ['a window that only says so', '<div aria-modal="true"><p>Folosim cookie-uri.</p></div>'],
  ])('is %s', async (_, part) => {
    expect(await textOf(`<div><p>Deschis zilnic.</p>${part}</div>`)).toBe('Deschis zilnic.');
  });
});

describe('what stays on a page', () => {
  it('is what holds for everybody, however it is announced', async () => {
    expect(await textOf('<div role="alert">În decembrie nu livrăm.</div>')).toBe(
      'În decembrie nu livrăm.',
    );
  });

  it('is what stands beside a menu, however short', async () => {
    const menu =
      '<nav><a href="/a">Acasă</a><a href="/b">Servicii</a><a href="/c">Contact</a></nav>';
    expect(await textOf(`<div>${menu}<p>Deschis zilnic.</p></div>`)).toBe('Deschis zilnic.');
  });

  it('is a list of products, and the menu of a restaurant', async () => {
    const products = '<ul><li><a href="/a">Pizza</a></li><li><a href="/b">Paste</a></li>';
    expect(await textOf(`${products}<li><a href="/c">Supe</a></li></ul>`)).toBe(
      '- Pizza\n- Paste\n- Supe',
    );
    const dishes = ['Pizza', 'Paste', 'Supe']
      .map((dish) => `<p><a href="/${dish}">${dish}</a> 32 lei, cu garnitură la alegere</p>`)
      .join('');
    expect(await textOf(`<div class="menu">${dishes}</div>`)).toContain('Pizza 32 lei');
  });

  it('is a note next to the price, and the end of an article', async () => {
    const page =
      '<article><header><p>Tarife</p></header><p>49 lei.</p><footer>Fără TVA.</footer></article>';
    expect(await textOf(`${page}<p>Sunați înainte.</p>`)).toBe(
      'Tarife\n49 lei.\n\nFără TVA.\n\nSunați înainte.',
    );
  });

  it('is what somebody can choose in a form at a price', async () => {
    const form = `<form><h2>Închirieri</h2><label>Nume <input></label>
      <label><input type="radio"> O zi 25 lei</label><input type="radio" id="b"><label for="b">Jumătate de zi 15 lei</label>
      <select><option value="">Alegeți</option><option>Cască - 5 lei</option><option>Pompă - gratuit</option></select>
      <label><input type="checkbox"> 0 - 100 lei</label><label><input type="checkbox"> Sunt de acord</label></form>`;
    expect(await textOf(form)).toBe(
      '## Închirieri\n\nO zi 25 lei Jumătate de zi 15 lei\n- Cască - 5 lei\n- Pompă - gratuit',
    );
  });

  it.each([
    'De la 28.00 lei',
    'Adaugă în coș 28 lei',
    '28 lei',
    '€ 28',
    'RON 28.00',
    'Meniul 2 - 28 lei',
    'Size 8 - $25',
    '3 la 99 lei',
    '28 lei (transport 0 lei)',
  ])('is the price on the button of a shop: %s', async (price) => {
    const page = `<p>Pizza cu ciuperci</p><button><span>${price}</span></button><button>Adaugă</button>`;
    expect(await textOf(page)).toBe(`Pizza cu ciuperci\n${price}`);
  });

  it('is a whole dish that lies in its button, however the page is written', async () => {
    const about = 'Blat subțire, sos de roșii și mozzarella. '.repeat(8);
    const page = `<h1>Meniu</h1><p>Livrăm zilnic.</p><button>
      <h3>Pizza Capricciosa</h3><p>${about}</p>
      ${' '.repeat(300)}<span>32,00
      lei</span></button>`;
    expect(await textOf(page)).toMatch(/# Pizza Capricciosa\n\nBlat subțire[^#]*\n32,00 lei$/u);
  });

  it('is also the first choice when that has a price', async () => {
    const select =
      '<select><option value="">Standard 50 lei</option><option value="x">Extra 100 lei</option></select>';
    expect(await textOf(select)).toBe('- Standard 50 lei\n- Extra 100 lei');
  });

  it('is a list of prices that lies in the name of its field', async () => {
    const options = Array.from(
      { length: 14 },
      (_, index) => `<option>${index + 2} zile de închiriere - ${index + 20} lei</option>`,
    );
    const text = await textOf(
      `<form><h2>Tarif</h2><label>Durata <select>${options.join('')}</select></label>
        <label>Județ <select><option>Alba</option></select></label></form>`,
    );
    expect(text).toMatch(/^## Tarif\n\nDurata\n- 2 zile de închiriere - 20 lei\n/u);
    expect(text).toMatch(/\n- 15 zile de închiriere - 33 lei$/u);
  });

  it.each(['trusted-by', 'trustees', 'klarobar', 'termlyceum', 'gdpr-notice'])(
    'is what only begins like the name of a cookie program: %s',
    async (name) => {
      expect(await textOf(`<div class="${name}"><p>Lucrăm cu alții.</p></div>`)).toBe(
        'Lucrăm cu alții.',
      );
    },
  );

  it('is the page about cookies itself', async () => {
    const page = '<div id="cookie-policy"><p>Folosim un singur cookie.</p></div>';
    expect(await textOf(`<div class="has-cookie-banner">${page}</div>`)).toBe(
      'Folosim un singur cookie.',
    );
  });
});

describe('a contact', () => {
  it('that stands only behind a link is written out', async () => {
    const page =
      '<p><a href="tel:+40722123456">Sunați-ne</a> sau <a href="mailto:a@example.ro?subject=x">scrieți</a></p>';
    expect(await textOf(page)).toBe('Sunați-ne (+40722123456) sau scrieți (a@example.ro)');
  });

  it('is not repeated when the link shows one', async () => {
    const page =
      '<p><a href="tel:+40722123456">0722 123 456</a>, <a href="mailto:B@example.ro">a@example.ro</a></p>';
    expect(await textOf(page)).toBe('0722 123 456, a@example.ro');
  });

  it.each([
    ['<a href="tel:0722000000"><div>0722 123 456</div></a>', '0722 123 456'],
    ['<a href="tel:112">112</a>', '112'],
    ['<a href="tel:0268123456"><i></i></a>', '0268123456'],
    ['<a href="tel:0268123456">Zilnic, 10:00-17:30</a>', 'Zilnic, 10:00-17:30 (0268123456)'],
    ['<a href="mailto:a@example.ro">0268 123 456</a>', '0268 123 456 (a@example.ro)'],
  ])('is compared with all that the link shows: %s', async (html, text) => {
    expect(await textOf(html)).toBe(text);
  });

  it.each(['tel:No%20appointments%20today%209', 'mailto:nobody', 'tel:%E0%A4%A', 'tel:'])(
    'is not %s',
    async (href) => {
      expect(await textOf(`<p><a href="${href}">Sunați-ne</a></p>`)).toBe('Sunați-ne');
    },
  );

  // "a@b.ro" after a first number of 0x10.
  const CODE = '107150723e627f';

  it.each([
    [
      `<a href="/cdn-cgi/l/email-protection" data-cfemail="${CODE}">[email&#160;protected]</a>`,
      'a@b.ro',
    ],
    [`<a href="/cdn-cgi/l/email-protection#${CODE}">Resurse umane</a>`, 'Resurse umane (a@b.ro)'],
    [
      `<a href="/cdn-cgi/l/email-protection#${CODE}"><span data-cfemail="${CODE}">[email]</span></a>`,
      'a@b.ro',
    ],
    ['<a href="/cdn-cgi/l/email-protection#faq-details">Întrebări</a>', 'Întrebări'],
  ])('is read when Cloudflare hides it from machines: %s', async (html, text) => {
    expect(await textOf(`<p>${html}</p>`)).toBe(text);
  });
});
