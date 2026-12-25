import { workOf } from '@website-assistant/core/testing/processor';
import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

/** The number is written with "^" before its raised digits. */
async function read(html: string): Promise<string> {
  return textOf(html.replaceAll(/\^(?<digits>\d+)/gu, '<sup>$<digits></sup>'));
}

describe('small raised digits', () => {
  it.each([
    ['Bilete la 12^50 lei', 'Bilete la 12,50 lei'],
    ['Bilete la 12^50 - 15^50 lei', 'Bilete la 12,50 - 15,50 lei'],
    ['Bilete la 12 - 15^50 lei', 'Bilete la 12 - 15,50 lei'],
    ['25^99 lei / m^2', '25,99 lei / m2'],
    ['25<sup>99 Lei</sup>', '25,99 Lei'],
    ['€ 25^99', '€ 25,99'],
    ['$25^99', '$25.99'],
    ['£ 19^99', '£ 19.99'],
    ['$1,250^99', '$1,250.99'],
    ['$1.250^99', '$1.250,99'],
    ['<del>30 lei</del> 25^99 lei', '25,99 lei'],
  ])('are cents beside a currency: %s', async (html, text) => {
    expect(await read(`<p>${html}</p>`)).toBe(text);
  });

  it.each([
    ['Luni - vineri 9^30 - 17^30'],
    ['Adulți 12^50'],
    ['10^6 bacterii'],
    ['1500^1 lei'],
    ['Intrare 50 lei, 9^30 - 17^30'],
  ])('stay raised where only a reader can tell what they are: %s', async (text) => {
    expect(await read(`<h2>Program și tarife</h2><p>${text}</p>`)).toBe(
      `## Program și tarife\n\n${text}`,
    );
  });

  it.each([
    ['O sală de 100 m^2', 'O sală de 100 m2'],
    ['Copiii nu plătesc^1', 'Copiii nu plătesc1'],
    ['9<sup hidden>30</sup> lei', '9 lei'],
  ])('belong to the word before them: %s', async (html, text) => {
    expect(await read(`<p>${html}</p>`)).toBe(text);
  });

  it('are found in one very long line without looking at any letter again and again', async () => {
    const line = `<p>${'9'.repeat(200_000)} ${'a 12^50 lei '.repeat(5000)}</p>`;
    let text = '';
    const work = await workOf(async () => {
      text = await read(line);
    });
    expect(text.match(/a 12,50 lei/gu)).toHaveLength(5000);
    expect(work).toBeLessThan(1000);
  });
});
