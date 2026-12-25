import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

const TITLES = '<tr><th>Tip</th><th>Copii</th><th>Adulți</th></tr>';
const RIGHT = '- Tip: Intrare; Copii: 10 lei; Adulți: 50 lei';

async function linesOf(rows: string): Promise<string> {
  return textOf(`<table>${rows}</table>`);
}

describe('the cells of a table', () => {
  it.each(['style="visibility: hidden"', 'aria-hidden="true"'])(
    'keep their column beside one that is there and not seen: %s',
    async (attribute) => {
      const row = `<tr><td>Intrare</td><td ${attribute}>10 lei</td><td>50 lei</td></tr>`;
      expect(await linesOf(TITLES + row)).toBe('- Tip: Intrare; Adulți: 50 lei');
    },
  );

  it('have no titles when nobody knows the column', async () => {
    const row = '<tr><td>Intrare</td><td style="display: none">10 lei</td><td>50 lei</td></tr>';
    expect(await linesOf(TITLES + row)).toBe('- Intrare: 50 lei');
  });

  it('keep their titles when the whole column is not there', async () => {
    const titles = '<tr><th>Tip</th><th hidden>Cod</th><th>Preț</th></tr>';
    const row = '<tr><td>Intrare</td><td hidden>X1</td><td>50 lei</td></tr>';
    expect(await linesOf(titles + row)).toBe('- Tip: Intrare; Preț: 50 lei');
  });

  it.each(['hidden', 'style="display: none"'])(
    'do not count a row that is not there, as in a browser: %s',
    async (attribute) => {
      const above = `<tr ${attribute}><td rowspan="2">Vara</td><td>10 lei</td><td>50 lei</td></tr>`;
      const row = '<tr><td>Intrare</td><td>10 lei</td><td>50 lei</td></tr>';
      expect(await linesOf(TITLES + above + row)).toBe(RIGHT);
      const between = `<tr><td rowspan="2">Vara</td><td>10 lei</td><td>50 lei</td></tr>
        <tr ${attribute}><td>11 lei</td><td>55 lei</td></tr><tr><td>5 lei</td><td>25 lei</td></tr>`;
      expect(await linesOf(TITLES + between)).toBe(
        '- Tip: Vara; Copii: 10 lei; Adulți: 50 lei\n- Tip: Vara; Copii: 5 lei; Adulți: 25 lei',
      );
    },
  );

  it('reach over a row that is there and not seen', async () => {
    const rows = `<tr><td rowspan="2">Vara</td><td>10 lei</td><td>50 lei</td></tr>
      <tr aria-hidden="true"><td>11 lei</td><td>55 lei</td></tr><tr><td>Iarna</td><td>5 lei</td><td>25 lei</td></tr>`;
    expect(await linesOf(TITLES + rows)).toBe(
      '- Tip: Vara; Copii: 10 lei; Adulți: 50 lei\n- Tip: Iarna; Copii: 5 lei; Adulți: 25 lei',
    );
  });

  it.each(['', ' ', 'x', '-1', '1.9'])('stand in one row when it says "%s"', async (span) => {
    const rows = `<tr><td rowspan="${span}">Intrare</td><td>10 lei</td><td>50 lei</td></tr>
      <tr><td>Prânz</td><td>20 lei</td><td>40 lei</td></tr>`;
    expect(await linesOf(TITLES + rows)).toBe(
      `${RIGHT}\n- Tip: Prânz; Copii: 20 lei; Adulți: 40 lei`,
    );
  });
});

describe('the titles of a table', () => {
  const ROW = '<tr><td>Intrare</td><td>10 lei</td><td>50 lei</td></tr>';

  it('can be headings', async () => {
    const titles = '<tr><th>Tip</th><th><h3>Copii</h3></th><th><h3>Adulți</h3></th></tr>';
    expect(await linesOf(titles + ROW)).toBe(RIGHT);
  });

  it('stand above rows with headings', async () => {
    const row = '<tr><td><h4>Intrare</h4></td><td>10 lei</td><td>50 lei</td></tr>';
    expect(await linesOf(TITLES + row)).toBe(RIGHT);
  });

  it.each([
    '<tr><th colspan="3">Bazin</th></tr>',
    '<tr><td colspan="3">Bazin</td></tr>',
    '<tr><th colspan="3"><h3>Bazin</h3></th></tr>',
  ])('stay when a name stands above some of the rows: %s', async (name) => {
    expect(await linesOf(TITLES + name + ROW)).toBe(`- Bazin\n${RIGHT}`);
  });

  it('are not said for a row below all of them when the first one is empty', async () => {
    const titles = '<tr><th></th><th>Vara</th><th>Iarna</th></tr>';
    const row = '<tr><td>Copii</td><td>10 lei</td><td>5 lei</td></tr>';
    const all = '<tr><td colspan="3">Prețuri cu TVA</td></tr>';
    expect(await linesOf(titles + row + all)).toBe(
      '- Copii; Vara: 10 lei; Iarna: 5 lei\n- Prețuri cu TVA',
    );
  });

  it('are said in every row when only one column has a title', async () => {
    const titles = '<tr><th></th><th>Preț (lei)</th></tr>';
    const row = '<tr><td>Adult</td><td>12<sup>50</sup></td></tr>';
    expect(await linesOf(titles + row)).toBe('- Adult; Preț (lei): 12^50');
    const both = '<tr><th></th><th>Vara</th><th>Iarna</th></tr>';
    const wide = '<tr><td>Copii</td><td colspan="2">10 lei</td></tr>';
    expect(await linesOf(both + wide)).toBe('- Copii; Vara / Iarna: 10 lei');
  });
});
