// One person who writes texts. What two people do at the same time is in `together.test.ts`.
import { chatOn } from '../../app/chat.ts';
import { expectGoodPage } from '../../app/checks.ts';
import { fillText, goTo, join, openText, publish } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

test('a new text stays one text, however often it is saved', async ({ place, personAt }) => {
  await place.makeSite('empty');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  await openText(page);
  await fillText(page, { title: 'Program', body: 'Luni.' });

  // The first answer gets lost on its way, so nobody can know that the text arrived.
  await page.route('**/api/sites/*/texts', async (route) => {
    await route.fetch();
    await route.abort();
  });
  const save = page.getByRole('button', { name: words.texts.saveDraft });
  await save.click();
  await expect(page.getByText(words.texts.notSaved)).toBeVisible();
  await page.unroute('**/api/sites/*/texts');
  await fillText(page, { body: 'Luni și marți.' });

  // The server has it by now, but what it has cannot be loaded either. The page says so, and keeps the words.
  let tried = 0;
  await page.route('**/api/texts/*', async (route) => {
    tried += 1;
    await route.abort();
  });
  await save.click();
  await expect.poll(() => tried, { timeout: 10_000 }).toBe(3);
  await expect(save).not.toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText(words.texts.notSaved)).toBeVisible();
  await expect(page.getByLabel(words.texts.body, { exact: true })).toHaveValue('Luni și marți.');
  await page.unroute('**/api/texts/*');

  await save.click();
  await expect(page.getByText(words.texts.conflict(1))).toBeVisible();
  await page.getByRole('button', { name: words.texts.overwrite }).click();
  await expect(page.getByText(words.texts.saved)).toBeVisible();
  await publish(page);
  await expect(page.getByText(words.texts.published)).toBeVisible();

  await goTo(page, words.general.texts);
  await expect(page.getByRole('link', { name: 'Program', exact: true })).toHaveCount(1);
  await page.getByRole('link', { name: words.texts.newText }).click();
  await expect(page.getByLabel(words.texts.title, { exact: true })).toHaveValue('');
});

test('a text that is too long says so, and nothing of it is cut', async ({ place, personAt }) => {
  await place.makeSite('empty');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  await openText(page);
  const long = 'a'.repeat(20_003);
  await fillText(page, { title: 'Program', body: long });
  await expect(page.getByText(words.texts.tooLong(3))).toBeVisible();
  await expect(page.getByLabel(words.texts.body, { exact: true })).toHaveValue(long);
  const save = page.getByRole('button', { name: words.texts.saveDraft });
  await expect(save).toHaveAttribute('aria-disabled', 'true');
});

test('an earlier version takes the place of unsaved words only after a yes', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  await openText(page, 'Program');
  const body = page.getByLabel(words.texts.body, { exact: true });
  await body.waitFor();
  const first = await body.inputValue();
  await fillText(page, { body: 'Alt program.' });
  await page.getByRole('button', { name: words.texts.version(1) }).click();
  await page.getByRole('button', { name: words.texts.takeVersion }).click();
  const question = page.getByRole('dialog');
  await question.getByRole('button', { name: words.general.cancel }).click();
  await page.getByRole('button', { name: words.texts.back }).click();
  await expect(body).toHaveValue('Alt program.');

  await page.getByRole('button', { name: words.texts.version(1) }).click();
  await page.getByRole('button', { name: words.texts.takeVersion }).click();
  await question.getByRole('button', { name: words.texts.takeVersion }).click();
  await expect(body).toHaveValue(first);
});

test('a text that is marked so reaches the visitor word for word', async ({ place, personAt }) => {
  const exact = 'Duminica este închis.\n\nDe sărbători:\n- sună înainte;\n- scrie-ne.';
  await place.makeSite('with texts');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  await openText(page, 'Program');
  await page.getByLabel(words.texts.exact).check();
  await fillText(page, { body: 'a'.repeat(2004) });
  await expect(page.getByText(words.texts.tooLong(4))).toBeVisible();
  await fillText(page, { body: exact });
  await expectGoodPage(page, 'exact text');
  await publish(page);
  await expect(page.getByText(words.texts.published)).toBeVisible();

  const visitor = await personAt(place.addresses.site);
  const chat = chatOn(visitor);
  await chat.open();
  await chat.ask('Este închis duminica?');
  await expect(chat.last.getByText('Duminica este închis.')).toHaveJSProperty('innerText', exact);
  await expectGoodPage(visitor, 'exact answer');

  await goTo(page, words.general.conversations);
  await page.getByRole('link', { name: 'Este închis duminica?' }).click();
  await expect(page.getByText(words.conversations.checks.exact)).toBeVisible();
  await expectGoodPage(page, 'exact answer, why');
});
