// The chat inside a customer's page. For the browser that is another site, so it guards both from each other.
import { chatOn } from '../../app/chat.ts';
import { expect, test } from '../../app/test.ts';
import { chatWords } from '../../app/words.ts';

const { chat: words, window } = chatWords;
const QUESTION = 'Cât costă o revizie de bicicletă?';

test('a site gets nothing of what was said elsewhere, and keeps its own', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  const { site, chat: address } = place.addresses;
  // First the same address in the same tab, but not inside the page of the customer.
  await page.goto(`${address}/c/demo`);
  await page.getByLabel(words.question).fill(QUESTION);
  await page.getByRole('button', { name: words.send }).click();
  await expect(page.getByRole('article')).toContainText('150 de lei');
  await page.reload();
  await expect(page.getByRole('article')).toContainText('150 de lei');

  await page.goto(site);
  const chat = chatOn(page);
  await chat.open();
  // The questions to begin with are there only while nothing was asked.
  await expect(chat.inside.getByText(words.suggestions)).toBeVisible();
  await expect(chat.inside.getByRole('article')).toHaveCount(0);
  await chat.ask(QUESTION);
  await page.reload();
  await chat.open();
  await expect(chat.last).toContainText('150 de lei');
});

test('a site that is not on the list gets no chat, and its visitors read that', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  // The same page, at another address than the one on the list.
  await page.goto(place.addresses.site.replace('127.0.0.1', 'localhost'));
  const { button } = chatOn(page);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(window.opening)).toBeVisible();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveCSS('outline-style', 'none');
  // The script waits ten seconds for the chat.
  await expect(page.getByText(window.unavailable)).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toBeFocused();
  await expect(dialog).toHaveCSS('outline-style', 'solid');
  await page.getByRole('button', { name: window.close }).click();
  await expect(button).toBeFocused();
});

test('the keyboard is in the window while the chat is on its way', async ({ place, page }) => {
  await place.makeSite('with texts');
  const { promise: arrival, resolve: arrive } = Promise.withResolvers<null>();
  await page.route('**/c/demo?*', async (route) => {
    await arrival;
    await route.continue();
  });
  await page.goto(place.addresses.site);
  await page.addStyleTag({ content: 'body { min-height: 300vh }' });
  const { button, question, arrived } = chatOn(page);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeFocused();
  // Who writes too early loses these letters, but not the window or the place on the page.
  await page.keyboard.type('O zi ');
  await expect(page.getByText(window.opening)).toBeVisible();
  arrive(null);
  await arrived();
  await page.keyboard.type('Bună');
  await expect(question).toHaveValue('Bună');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});

test('the keyboard is on our button when the page has dropped what opened the chat', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, arrived } = chatOn(page);
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<a href="/help" data-assistant-open>Ajutor</a>');
  });
  const own = page.getByRole('link', { name: 'Ajutor' });
  await own.click();
  await arrived();
  await own.evaluate((link) => {
    link.remove();
  });
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});
