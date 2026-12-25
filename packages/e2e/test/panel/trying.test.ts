// Whoever writes a text sees what visitors would get, before they get it.
import { expectGoodPage } from '../../app/checks.ts';
import { fillText, goTo, join, openText } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const QUESTION = 'Lucrați duminica?';

test('a question is tried against the words on the screen', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  const dialog = page.getByRole('dialog');
  const open = page.getByRole('button', { name: words.texts.tryOut });
  const ask = dialog.getByRole('button', { name: words.texts.ask });
  const question = dialog.getByLabel(words.conversations.question);
  const answer = dialog.getByRole('status').first();

  // What visitors get now has nothing about it.
  await goTo(page, words.general.texts);
  await open.click();
  await question.fill('Vindeți avioane?');
  await ask.click();
  await expect(answer).toContainText(words.conversations.outcomes.fallback);
  await expect(dialog.getByText(words.conversations.reasons['not in the texts'])).toBeVisible();
  await expectGoodPage(page, 'try out, no answer');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await openText(page, 'Program');
  await fillText(page, { body: 'Duminica lucrăm până la 14:00.' });
  await open.click();
  await question.fill(QUESTION);
  await page.keyboard.press('Enter');
  await expect(answer).toContainText('Duminica lucrăm până la 14:00.');
  await dialog.getByText(words.conversations.why).click();
  await expect(dialog.getByText(words.conversations.onScreen)).toBeVisible();
  await expect(dialog.getByRole('row', { name: words.conversations.step.write })).toBeVisible();
  await expectGoodPage(page, 'try out');
  await dialog.getByRole('button', { name: words.general.close }).click();

  // The question is still there after the correction, and the old answer is not.
  await fillText(page, { body: 'Duminica nu lucrăm.' });
  await open.click();
  await expect(question).toHaveValue(QUESTION);
  await expect(answer).toBeEmpty();
  // The new one is there when the window opens again, also when it was closed before it came.
  const sent = Promise.withResolvers<null>();
  await page.route('**/trials', async (route) => {
    await sent.promise;
    await route.continue();
  });
  await ask.click();
  await expect(answer).toContainText(words.texts.answering);
  await dialog.getByRole('button', { name: words.general.close }).click();
  await expect(dialog).toBeHidden();
  sent.resolve(null);
  await open.click();
  await expect(answer).toContainText('Duminica nu lucrăm.');
  // An answer does not stand under another question.
  await question.fill('Lucrați lunea?');
  await expect(answer).toBeEmpty();
});
