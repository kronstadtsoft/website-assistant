import { fillText, goTo, invite, join, openText } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

test('somebody who signed out comes back with their passkey', async ({ place, personAt }) => {
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, 'Ana');
  await owner.getByRole('button', { name: words.account.signOut }).click();
  await owner.getByRole('button', { name: words.signIn.passkey }).click();
  await expect(owner.getByRole('link', { name: 'Ana' })).toBeVisible();
});

test('a link works once', async ({ place, personAt }) => {
  const link = await place.ownerLink('Ana');
  await join(await personAt(link));
  const second = await personAt(link);
  await expect(second.getByRole('heading', { name: words.welcome.badLink })).toBeVisible();
});

test('another device gets a passkey of its own, and the first one sees it', async ({
  place,
  personAt,
}) => {
  const laptop = await personAt(await place.ownerLink('Ana'));
  await join(laptop);
  await goTo(laptop, 'Ana');
  await expect(laptop.getByText(words.account.onlyOne)).toBeVisible();
  await laptop.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await laptop.getByRole('button', { name: words.account.addDevice }).click();
  await expect(laptop.getByRole('img', { name: words.account.qrCode })).toBeVisible();
  await laptop.getByRole('button', { name: words.account.copyLink }).click();
  const link = await laptop.evaluate(async () => navigator.clipboard.readText());

  const phone = await personAt(link);
  await join(phone);
  await expect(laptop.getByText(words.account.deviceAdded)).toBeVisible();
  await expect(laptop.getByText(words.account.onlyOne)).toBeHidden();

  // The laptop signed in with the first one. Without it, the laptop is out.
  await laptop.getByRole('button', { name: words.account.removePasskey }).first().click();
  const question = laptop.getByRole('dialog');
  await expect(question).toContainText('vei fi deconectat');
  await question.getByRole('button', { name: words.account.removePasskey }).click();
  await expect(laptop.getByRole('heading', { name: words.signIn.title })).toBeVisible();
  await expect(laptop.getByRole('navigation')).toBeHidden();
  await phone.goto(`${place.addresses.panel}/account`);
  await expect(phone.getByText(words.account.onlyOne)).toBeVisible();
});

test('a session that ends does not lose what somebody was writing', async ({ place, personAt }) => {
  await place.makeSite('empty');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await openText(owner);
  await fillText(owner, { title: 'Program', body: 'Un text lung.' });

  await owner.context().clearCookies();
  await owner.getByRole('button', { name: words.texts.saveDraft }).click();
  const door = owner.getByRole('dialog', { name: words.signIn.title });
  await door.getByRole('button', { name: words.signIn.passkey }).click();
  await expect(door).toBeHidden();
  await expect(owner.getByLabel(words.texts.body, { exact: true })).toHaveValue('Un text lung.');
  await owner.getByRole('button', { name: words.texts.saveDraft }).click();
  await expect(owner.getByText(words.texts.saved)).toBeVisible();
});

test('somebody who lost access is out at once', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  const viewer = await personAt(
    await invite(owner, { name: 'Radu', role: words.people.roles.viewer }),
  );
  await join(viewer);
  await goTo(viewer, words.general.texts);
  // Before the list is there, nobody sees a way to write a text.
  await expect(viewer.getByRole('link', { name: 'Program', exact: true })).toBeVisible();
  await expect(viewer.getByRole('link', { name: words.texts.newText })).toBeHidden();

  await owner.getByRole('button', { name: 'Radu' }).click();
  await owner.getByRole('dialog').getByRole('button', { name: words.people.remove }).click();
  await owner.getByRole('dialog').last().getByRole('button', { name: words.people.remove }).click();
  await expect(owner.getByText(words.people.removed('Radu'))).toBeVisible();

  await goTo(viewer, words.general.conversations);
  await expect(viewer.getByRole('dialog', { name: words.signIn.title })).toBeVisible();
});
