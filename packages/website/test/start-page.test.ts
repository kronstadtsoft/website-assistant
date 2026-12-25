import { describe, expect, it } from 'vitest';
import { partsIn, textOf } from './website.ts';

const LONG = 'Reparăm biciclete de oraș și de munte, cu piese pe care le avem mereu în atelier. '
  .repeat(3)
  .trim();
const MAIN = `<main><h2>Revizie</h2><p>${LONG}</p></main>`;

describe('the start page', () => {
  it('has the address, the telephone and the hours that stand around it, before the rest', async () => {
    const page = `${MAIN}<footer>
      <div><h4>Contact</h4><p>Atelierul Lin</p><p>Str. Lungă 5<br>Brașov</p><a href="tel:+40722123456">Sunați</a></div>
      <div><h4>Program</h4><p>Luni - vineri: 9 - 17</p><p>Sâmbătă: închis</p></div></footer>`;
    expect(await partsIn(page, true)).toStrictEqual([
      ': Contact\n- Atelierul Lin\n- Str. Lungă 5\n- Brașov\n- Sunați (+40722123456) / Program\n- Luni - vineri: 9 - 17\n- Sâmbătă: închis',
      `Revizie: ${LONG}`,
    ]);
  });

  it('has all that stands around it, except the links elsewhere', async () => {
    const page = `<header><a href="/">Magazin</a> <span>Cerrado los lunes</span></header>${MAIN}
      <footer><nav><p>Navigare</p><a href="/proba">90 de zile gratuit</a></nav>
      <div><p>Ghiduri</p><a href="/psd2">Plăți cu PSD2</a></div>
      <div><p>Program</p><p>Luni - vineri</p><p>9 - 17</p><p>Pauză</p><p>12 - 13</p></div>
      <div><p>Social</p><a href="https://social.example/lin">Pagina noastră</a><p>Creat cu drag</p></div></footer>`;
    expect(await textOf(page, true)).toBe(
      `- Cerrado los lunes\n\n- Navigare\n- Ghiduri\n- Program\n- Luni - vineri\n- 9 - 17\n- Pauză\n- 12 - 13\n- Social\n- Creat cu drag\n\n## Revizie\n\n${LONG}`,
    );
  });

  it('has no headings from there with nothing but links below them', async () => {
    const page = `<header><h1>Atelierul Lin</h1><nav><a href="/">Acasă</a> <a href="/preturi">Prețuri</a></nav></header>${MAIN}
      <aside><h3>Noutăți</h3><a href="/a">Am deschis un atelier nou</a></aside>
      <footer><h4>Utile</h4><a href="/termeni">Termeni</a> <a href="#sus">Sus</a><p>© 2019 Atelierul Lin</p></footer>`;
    expect(await textOf(page, true)).toBe(`## Revizie\n\n${LONG}`);
  });

  it('has what stands beside its main part, whatever it is called', async () => {
    const page = `<div class="top"><span>Non-stop</span></div>${MAIN}<div class="bottom"><a href="https://maps.example/x">Piața Sfatului 3</a></div>`;
    expect(await textOf(page, true)).toBe(
      `- Non-stop\n\n- Piața Sfatului 3\n\n## Revizie\n\n${LONG}`,
    );
  });

  it('has the same from a page without a main part', async () => {
    const page =
      '<header><p>Tel. 0268 123 456</p></header><p>Bun venit.</p><footer><p>Str. Lungă 5, Brașov.</p><p>Etaj 2</p></footer>';
    expect(await textOf(page, true)).toBe(
      '- Tel. 0268 123 456\n\n- Str. Lungă 5, Brașov.\n- Etaj 2\n\nBun venit.',
    );
  });

  it('has every account around it, also when two of them end in the same way', async () => {
    const page = `<main><p>RON: RO67 BTRL RONC RT00 1234 5678</p></main>
      <footer><h4>EUR</h4><p>RO17 BTRL EURC RT00 1234 5678</p></footer>`;
    expect(await textOf(page, true)).toBe(
      'EUR\n- RO17 BTRL EURC RT00 1234 5678\n\nRON: RO67 BTRL RONC RT00 1234 5678',
    );
  });

  it('has the telephone behind a link that shows only the opening hours', async () => {
    const page = '<p>Bookings: <a href="tel:+442079460958">Mon-Fri 0800-1700</a></p>';
    expect(await textOf(page)).toBe('Bookings: Mon-Fri 0800-1700 (+442079460958)');
  });

  it('has the contacts of its menus, each once, however they are written', async () => {
    const menu = (link: string): string =>
      `<nav><ul><li><a href="/a">Acasă</a></li><li>${link}</li></ul></nav>`;
    const page = `${menu('<a href="tel:+40722123456">Sunați</a>')}${menu('<a href="tel:0722123456">0722 123 456</a>')}
      ${menu('<a href="/cdn-cgi/l/email-protection" data-cfemail="107150723e627f">[email]</a>')}<p>Bun venit.</p>`;
    expect(await textOf(page, true)).toBe('- Sunați (+40722123456)\n\n- a@b.ro\n\nBun venit.');
  });

  it('has the hours that stand in a menu', async () => {
    const menu =
      '<nav><ul><li><a href="/a">Acasă</a></li><li>Luni - vineri</li><li>9 - 17</li></ul></nav>';
    expect(await textOf(`<header>${menu}</header><p>Bun venit.</p>`, true)).toBe(
      '- Luni - vineri\n- 9 - 17\n\nBun venit.',
    );
  });

  it('has an address behind a link, and no link with only a year', async () => {
    const footer = `<footer><p>Str. Lungă 5</p><a href="/raport">Raport 2025</a>
      <div><a href="/contact">office@example.ro</a></div></footer>`;
    expect(await textOf(`<p>Bun venit.</p>${footer}`, true)).toBe(
      '- Str. Lungă 5\n- office@example.ro\n\nBun venit.',
    );
  });

  it('has the number of the company, and not whose the website is', async () => {
    const footer =
      '<footer><p>© 2019 Clinica Zâmbet</p><p>© 2019 Zâmbet SRL, CUI 123456</p></footer>';
    expect(await textOf(`<p>Bun venit.</p>${footer}`, true)).toBe(
      '- © 2019 Zâmbet SRL, CUI 123456\n\nBun venit.',
    );
  });

  it('does not repeat a contact of its own text', async () => {
    const menu = '<nav><a href="tel:+40722123456">+40 722 123 456</a></nav>';
    expect(await textOf(`${menu}<p>Telefon: 0722 123 456.</p>`, true)).toBe(
      'Telefon: 0722 123 456.',
    );
  });

  it('has no number that a visitor wrote', async () => {
    const comments =
      '<div id="comments"><nav><a href="tel:0799999999">Sunați-mă pe mine</a></nav></div>';
    expect(await textOf(`<p>Bun venit.</p>${comments}`, true)).toBe('Bun venit.');
  });

  it('is empty when it needs its scripts, whatever stands around it', async () => {
    const page = '<nav><a href="tel:112">112</a></nav><div id="root"></div><footer>Etaj 2</footer>';
    expect(await textOf(page, true)).toBe('no text');
  });
});

describe('a telephone in a heading', () => {
  it('stays when only another one beside it stands elsewhere too', async () => {
    const page =
      '<header><h4>Urgențe</h4><p>0722 123 456 / 0733 123 456</p></header><p>Recepție: 0733 123 456.</p>';
    expect(await textOf(page, true)).toContain('0722 123 456 / 0733 123 456');
  });

  it.each(['0722‑123‑456', '0722−123−456'])('is one with any kind of dash: %s', async (number) => {
    const page = `<header><h4>${number}</h4></header><p>Bun venit.</p>`;
    expect(await textOf(page, true)).toBe(`${number}\n\nBun venit.`);
  });

  const heading = '<header><h4>0722 123 456</h4><a href="/">Acasă</a></header>';

  it.each([
    ['alone', '', '0722 123 456'],
    ['and in the footer', '<footer><p>0722 123 456</p></footer>', '0722 123 456'],
  ])('is kept when it stands there %s', async (_, footer, kept) => {
    expect(await textOf(`${heading}${MAIN}${footer}`, true)).toContain(kept);
  });
});

describe('another page', () => {
  it('has nothing that stands around every page', async () => {
    const page = `${MAIN}<footer><p>Str. Lungă 5, Brașov.</p></footer>`;
    expect(await textOf(page)).toBe(`## Revizie\n\n${LONG}`);
  });
});

describe('the menu of a restaurant', () => {
  const dishes = ['Pizza', 'Paste', 'Supe'];

  it('stays when it is the main part', async () => {
    const links = dishes.map((dish) => `<a href="/${dish}">${dish}</a> `).join('');
    expect(await textOf(`<main class="menu">${links}</main>`)).toBe('Pizza Paste Supe');
  });

  it('stays when its links have prices', async () => {
    const links = dishes.map((dish) => `<p><a href="/${dish}">${dish} 32 lei</a></p>`).join('');
    expect(await textOf(`<div class="menu">${links}</div>`)).toBe(
      'Pizza 32 lei\nPaste 32 lei\nSupe 32 lei',
    );
  });

  it('stays when its links say more than a name', async () => {
    const more = 'cu sos de roșii, busuioc și brânză de la o fermă de lângă Brașov.';
    const links = dishes.map((dish) => `<p><a href="/${dish}">${dish} ${more}</a></p>`).join('');
    expect(await textOf(`<div class="menu">${links}</div>`)).toContain(`Paste ${more}`);
  });
});
