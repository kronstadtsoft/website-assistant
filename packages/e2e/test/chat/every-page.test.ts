// The chat, on its own and on a customer's site: with the rules of WCAG 2.2 AA, in light and dark, and down to 320 pixels.
import { chatOn } from '../../app/chat.ts';
import { expectGoodPage } from '../../app/checks.ts';
import { expect, test } from '../../app/test.ts';
import { chatWords } from '../../app/words.ts';

const { chat: words } = chatWords;

test('the chat', async ({ place, page }) => {
  await place.makeSite('with texts');
  await page.goto(`${place.addresses.chat}/c/demo`);
  await page.getByLabel(words.question).waitFor();
  await expectGoodPage(page, 'chat');

  await page.getByRole('button', { name: 'Cât costă o revizie de bicicletă?' }).click();
  await expect(page.getByRole('article')).toContainText('150 de lei');
  await expectGoodPage(page, 'answer');

  await page.getByRole('button', { name: words.menu }).click();
  await expectGoodPage(page, 'menu');
  await page.getByRole('button', { name: words.remove }).click();
  await expectGoodPage(page, 'delete');
});

test("a customer's page with the button, and with the chat open on it", async ({ place, page }) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const chat = chatOn(page);
  await chat.button.waitFor();
  await expectGoodPage(page, 'site');
  await chat.open();
  await expectGoodPage(page, 'site with the chat');
});
