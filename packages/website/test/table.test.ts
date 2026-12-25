import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

describe('a table', () => {
  const rowOf = (...cells: string[]): string =>
    `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`;

  it('has the title of the column in every line', async () => {
    const rows = rowOf('Consultație', '150 lei') + rowOf('Control', 'gratuit');
    expect(await textOf(`<table><tr><th>Serviciu</th><th>Preț</th></tr>${rows}</table>`)).toBe(
      '- Serviciu: Consultație; Preț: 150 lei\n- Serviciu: Control; Preț: gratuit',
    );
  });

  it('has no titles that somebody only guesses', async () => {
    const bold = rowOf('<b>Consultație</b>', '<b>200 lei</b>') + rowOf('Control', '100 lei');
    expect(await textOf(`<table>${bold}</table>`)).toBe(
      '- Consultație: 200 lei\n- Control: 100 lei',
    );
    const three = rowOf('<b>Cine</b>', '<b>Vara</b>', '<b>Iarna</b>') + rowOf('Copii', '', '30');
    expect(await textOf(`<table>${three}</table>`)).toBe('- Cine | Vara | Iarna\n- Copii | - | 30');
  });

  it('needs no titles when it has two columns', async () => {
    const rows = rowOf('Luni', '9 - 17') + rowOf('Sâmbătă', 'închis');
    const side = '<tr><th>Duminică</th><td>închis</td></tr>';
    expect(await textOf(`<table>${rows}${side}</table>`)).toBe(
      '- Luni: 9 - 17\n- Sâmbătă: închis\n- Duminică: închis',
    );
  });

  it('says for all rows and columns what stands in several', async () => {
    const titles = '<thead><tr><th>Cine</th><th>Vara</th><th>Iarna</th></tr></thead>';
    const rows =
      '<tr><td rowspan="2">Adulți</td><td>50 lei</td><td>30 lei</td></tr><tr><td colspan="2">sub 1,5 m: gratuit</td></tr>' +
      '<tr><td colspan="3">Prețuri cu TVA</td></tr>';
    expect(await textOf(`<table>${titles}${rows}</table>`)).toBe(
      '- Cine: Adulți; Vara: 50 lei; Iarna: 30 lei\n' +
        '- Cine: Adulți; Vara / Iarna: sub 1,5 m: gratuit\n- Prețuri cu TVA',
    );
  });

  it('knows the column of every cell when others reach into its row', async () => {
    const titles = '<tr><th>Tip</th><th>Copii</th><th>Adulți</th></tr>';
    const rows =
      '<tr><td>Zi</td><td rowspan="3">10 lei</td><td>20 lei</td></tr>' +
      '<tr><td rowspan="2">Seară</td><td>25 lei</td></tr><tr><td>30 lei</td></tr>';
    expect(await textOf(`<table>${titles}${rows}</table>`)).toBe(
      '- Tip: Zi; Copii: 10 lei; Adulți: 20 lei\n' +
        '- Tip: Seară; Copii: 10 lei; Adulți: 25 lei\n- Tip: Seară; Copii: 10 lei; Adulți: 30 lei',
    );
  });

  it.each(['0', '9'])('has cells that end with their group: %s', async (span) => {
    const first = `<tr><td rowspan="${span}">Vara</td><td>Luni</td><td>8</td></tr>${rowOf('Marți', '9')}`;
    const groups = `<tbody>${first}</tbody><tbody>${rowOf('Iarna', 'Luni', '10')}</tbody>`;
    expect(await textOf(`<table>${groups}</table>`)).toBe(
      '- Vara | Luni | 8\n- Vara | Marți | 9\n- Iarna | Luni | 10',
    );
  });

  it('keeps titles that stand alone', async () => {
    expect(await textOf('<table><tr><th>Telefon</th><th>112</th></tr></table>')).toBe(
      '- Telefon: 112',
    );
  });

  it('keeps what stands above it', async () => {
    const rows = rowOf('Luni', '12 lei');
    expect(await textOf(`<table><caption>Copii</caption>${rows}</table>`)).toBe(
      '- Copii\n- Luni: 12 lei',
    );
  });

  it('leaves out rows and cells that nobody sees', async () => {
    const rows =
      '<tbody hidden><tr><td>Luni</td><td>12 - 18</td></tr></tbody>' +
      '<tr><td>Luni</td><td style="display: none">10 - 12</td><td>8 - 10</td></tr>';
    expect(await textOf(`<table>${rows}</table>`)).toBe('- Luni: 8 - 10');
  });

  it('that only arranges the page is read like the rest of it', async () => {
    const page = '<table><tr><td><h2>Program</h2><p>Zilnic, 9 - 17.</p></td></tr></table>';
    expect(await textOf(page)).toBe('## Program\n\nZilnic, 9 - 17.');
  });

  describe('that is large', () => {
    it('has its titles only once when they are too long to write them again', async () => {
      const title = 'a'.repeat(1000);
      const page = `<table><tr><th>${title}</th><th>Preț</th></tr>${rowOf('1', '2').repeat(499)}${rowOf('3', '4')}</table>`;
      const text = await textOf(page);
      expect(text).toHaveLength(4511);
      expect(text).toMatch(/^- a{1000}: Preț\n+- 1: 2\n[^]*\n- 3: 4$/u);
    });

    it('has all rows when their cells reach everywhere', async () => {
      const wide = '<tr><td colspan="99999" rowspan="99999">1</td></tr>'.repeat(500);
      const text = await textOf(`<table>${wide}${rowOf('Ultimul')}</table>`);
      expect(text).toMatch(/^- 1\n[^]*\n- 1: Ultimul$/u);
      expect(text.length).toBeLessThan(100_000);
    });

    it('has a long text only where it begins', async () => {
      const long = `<tr><td rowspan="100">${'Detalii. '.repeat(100)}</td><td>1</td></tr>`;
      const text = await textOf(`<table>${long}${rowOf('2').repeat(98)}${rowOf('3')}</table>`);
      expect(text).toMatch(/^- Detalii\. [^]*: 1\n+- …: 2\n[^]*\n- …: 3$/u);
      expect(text.length).toBeLessThan(2000);
    });

    it('is not made far larger by short texts for all its rows', async () => {
      const first = `<tr>${'<td rowspan="0">a</td>'.repeat(100)}</tr>`;
      const text = await textOf(`<table>${first}${rowOf('b').repeat(1999)}${rowOf('c')}</table>`);
      expect(text).toMatch(/^- a \| a [^]*\n- b\n[^]*\n- c$/u);
      expect(text.length).toBeLessThan(100_000);
    });
  });
});
