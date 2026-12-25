// What visitors asked goes into a file, for somebody who works with it elsewhere or for a visitor who wants a copy.
import { chatOn } from '../../app/chat.ts';
import { expectGoodPage } from '../../app/checks.ts';
import { goTo, join } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const PRICE = 'Cât costă o revizie de bicicletă?';
const UNKNOWN = 'Vindeți trotinete?';

test('the questions that are on the screen can be downloaded, but not while a date is half typed', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const visitor = await personAt(place.addresses.site);
  const chat = chatOn(visitor);
  await chat.open();
  await chat.ask(PRICE);
  await expect(chat.last).toContainText('150 de lei');
  await chat.ask(UNKNOWN);
  await expect(chat.last).toContainText(UNKNOWN);

  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.conversations);
  await expect(owner.getByRole('link', { name: UNKNOWN })).toBeVisible();

  const download = owner.getByRole('button', { name: words.conversations.download });
  const from = owner.getByLabel(words.conversations.from, { exact: true });
  await from.pressSequentially('12');
  await from.blur();
  await expect(download).toBeDisabled();
  await expectGoodPage(owner, 'half a date');
  await from.clear();
  await from.blur();
  await expect(download).toBeEnabled();

  const [file] = await Promise.all([owner.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toMatch(/^demo \d{4}-\d{2}-\d{2}\.xlsx$/u);

  await goTo(owner, words.general.history);
  await expect(
    owner.getByText(words.history.actions['conversations.exported']('demo', '')),
  ).toBeVisible();
});
