// Programs that open a window say of the page behind it that nobody sees it.
import { describe, expect, it } from 'vitest';
import { textOf } from './website.ts';

const PAGE = '<div aria-hidden="true"><p>Deschis zilnic.</p></div>';

describe('a page behind an open window', () => {
  it.each([
    ['one about cookies', '<div role="dialog"><p>Folosim cookie-uri.</p></div>'],
    ['one that lies deeper', '<div><div role="alertdialog"><p>Bun venit!</p></div></div>'],
    ['one of the browser', '<dialog open><p>Bun venit!</p></dialog>'],
  ])('is read, without the window: %s', async (_, window) => {
    expect(await textOf(PAGE + window)).toBe('Deschis zilnic.');
  });

  it('is read without other windows that are closed', async () => {
    const closed = '<div class="modal fade" aria-hidden="true"><p>Trimite unui prieten</p></div>';
    const open = '<div role="dialog"><p>Folosim cookie-uri.</p></div>';
    expect(await textOf(PAGE + closed + open)).toBe('Deschis zilnic.');
  });
});

describe('a part that nobody sees', () => {
  it.each([
    ['there is no window', ''],
    ['the window is hidden', '<div role="dialog" hidden><p>Bun venit!</p></div>'],
    ['the window is behind something hidden', '<div hidden><p role="dialog">Bun venit!</p></div>'],
    ['the window is closed', '<dialog><p>Bun venit!</p></dialog>'],
  ])('stays out when %s', async (_, window) => {
    expect(await textOf(`<p>Sunați-ne.</p>${PAGE}${window}`)).toBe('Sunați-ne.');
  });
});
