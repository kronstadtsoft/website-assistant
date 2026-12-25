import { chatOn } from '../app/chat.ts';
import { expect, test } from '../app/test.ts';
import { chatWords } from '../app/words.ts';

const { chat: words } = chatWords;
const QUESTION = 'Cât costă o revizie de bicicletă?';

test('the chat works in a browser that keeps nothing, until the visitor goes on', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const chat = chatOn(page);
  await chat.open();
  const storage = chat.inside.locator('html').evaluate(() => sessionStorage.length);
  await expect(storage).rejects.toThrow('The operation is insecure');
  await chat.ask(QUESTION);
  await expect(chat.last).toContainText('150 de lei');

  await page.reload();
  await chat.open();
  await expect(chat.inside.getByText(words.suggestions)).toBeVisible();
  await expect(chat.inside.getByRole('article')).toHaveCount(0);
  await chat.ask(QUESTION);
  await expect(chat.last).toContainText('150 de lei');
});
