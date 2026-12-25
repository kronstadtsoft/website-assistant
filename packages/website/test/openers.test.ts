import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

describe('the parts that visitors open', () => {
  it('are an answer below its question', async () => {
    const page = `<button aria-controls="a0 a1">Aveți parcare?</button><div id="a1" hidden><p>Da, gratuită.</p></div>
      <a data-toggle="collapse" href="#a2">Primiți câini?</a><div id="a2" hidden><p>Da.</p></div>
      <details><summary>Acceptați carduri?</summary><p>Da, toate.</p></details>`;
    expect(await textOf(page)).toBe(
      '#### Aveți parcare?\n\nDa, gratuită.\n\n#### Primiți câini?\n\nDa.\n\n#### Acceptați carduri?\n\nDa, toate.',
    );
  });

  it('have the name of their own tab', async () => {
    const page = `<div role="tablist"><button role="tab" aria-selected="true" aria-controls="a">Adulți</button>
      <button role="tab" aria-selected="false" aria-controls="b">Copii</button></div>
      <div id="a"><p>Tariful este 50 lei.</p></div><div id="b" hidden><p>Tariful este 10 lei.</p></div>`;
    expect(await textOf(page)).toBe(
      '#### Adulți\n\nTariful este 50 lei.\n\n#### Copii\n\nTariful este 10 lei.',
    );
  });

  it('keep their own headings below that name', async () => {
    const page = `<ul class="nav nav-tabs"><li><a data-toggle="tab" href="#a">Vara</a></li><li><a data-toggle="tab" href="#b">Iarna</a></li></ul>
      <div id="a"><h2>Tarife</h2><h3>Copii</h3><p>10 lei</p></div><div id="b" style="display: none"><p>Închis.</p></div>`;
    expect(await textOf(page)).toBe(
      '#### Vara\n\n##### Tarife\n\n###### Copii\n\n10 lei\n\n#### Iarna\n\nÎnchis.',
    );
  });

  it('can follow a button that does not name them, also one in a heading', async () => {
    const page = `<h2>Întrebări</h2><h3><button aria-expanded="false">Aveți parcare?</button></h3><div hidden>Da, gratuită.</div>
      <div><button aria-expanded="false">Primiți câini?</button></div><div style="display: none">Da.</div>`;
    expect(await textOf(page)).toBe(
      '## Întrebări\n\n### Aveți parcare?\n\nDa, gratuită.\n\n#### Primiți câini?\n\nDa.',
    );
  });

  it('keep what stands between them and their name', async () => {
    const card = (id: string, name: string, price: number): string =>
      `<button aria-controls="${id}">${name}</button><p>de la ${price} lei</p><div id="${id}" hidden>Fără durere.</div>`;
    expect(await textOf(card('a', 'Implant', 900) + card('b', 'Albire', 300))).toBe(
      '#### Implant\n\nde la 900 lei\nFără durere.\n\n#### Albire\n\nde la 300 lei\nFără durere.',
    );
  });

  it('are named once, and not by the button that closes them', async () => {
    const page = `<button aria-controls="a">Program</button><div id="a" hidden>Zilnic, 9 - 17.
      <button aria-controls="a">Închide</button></div><button aria-expanded="false" aria-controls="a b">Arată tot</button>`;
    expect(await textOf(page)).toBe('#### Program\n\nZilnic, 9 - 17.');
  });

  it('can follow a button with a script between them', async () => {
    const page = `<p>Bun venit.</p><button aria-expanded="false">Aveți parcare?</button><script>start()</script><div hidden>Da.</div>`;
    expect(await textOf(page)).toBe('Bun venit.\n\n#### Aveți parcare?\n\nDa.');
  });

  it('can be named by something in another one that is named so too, thousands of times', async () => {
    const chain = Array.from(
      { length: 7000 },
      (_, index) =>
        `<div aria-controls="t${index + 1}" aria-expanded="false"><span id="t${index}">a</span></div>`,
    );
    const page = `<div aria-controls="t0" aria-expanded="false">a</div>${chain.join('')}<h2>Program</h2><div id="t7000">Zilnic</div>`;
    expect(await textOf(page)).toContain('Zilnic');
  });

  it('stay in the row of their table', async () => {
    const page = `<table><tr><td><button aria-expanded="false" aria-controls="a">Implant</button></td><td>900 lei</td></tr>
      <tr id="a" hidden><td colspan="2">Fără durere.</td></tr></table>`;
    expect(await textOf(page)).toBe('- Implant: 900 lei\n- Fără durere.');
  });
});
