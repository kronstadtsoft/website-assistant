// Each page of the panel once: with the rules of WCAG 2.2 AA, in light and dark, and down to 320 pixels.
import { chatOn } from '../../app/chat.ts';
import { expectGoodPage } from '../../app/checks.ts';
import { goTo, join } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

test('the door', async ({ place, personAt }) => {
  const link = await place.ownerLink('Ana');
  const owner = await personAt(place.addresses.panel);
  await owner.getByRole('button', { name: words.signIn.passkey }).waitFor();
  await expectGoodPage(owner, 'door');
  await owner.goto(link);
  await owner.getByRole('button', { name: words.welcome.makePasskey }).waitFor();
  await expectGoodPage(owner, 'welcome');
  await join(owner);
  await owner.getByRole('heading', { name: words.general.empty }).waitFor();
  await expectGoodPage(owner, 'first page');
});

test('the pages of a site', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const visitor = await personAt(place.addresses.site);
  const chat = chatOn(visitor);
  await chat.open();
  await chat.ask('Cât costă o revizie de bicicletă?');
  await expect(chat.last).toContainText('150 de lei');

  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await owner.getByText(words.overview.nothingToDo).waitFor();
  await expectGoodPage(owner, 'overview');

  await goTo(owner, words.general.texts);
  await owner.getByRole('link', { name: 'Program', exact: true }).waitFor();
  await expectGoodPage(owner, 'texts');

  await owner.getByRole('link', { name: 'Program', exact: true }).click();
  await owner.getByLabel(words.texts.body, { exact: true }).waitFor();
  await expectGoodPage(owner, 'text');

  await owner.getByRole('link', { name: words.general.conversations }).click();
  await owner.getByRole('link', { name: 'Cât costă' }).waitFor();
  await expectGoodPage(owner, 'conversations');

  await owner.getByRole('link', { name: 'Cât costă' }).click();
  await owner.getByText(words.conversations.step.write, { exact: true }).waitFor();
  await expectGoodPage(owner, 'conversation');

  await owner.getByRole('link', { name: words.general.settings }).click();
  await owner.getByLabel(words.settings.fields.writer).waitFor();
  await expectGoodPage(owner, 'settings');
});

test('the look of a site', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.look);
  await owner.getByLabel(words.look.ownDark).check();
  await owner.getByText(words.look.dark, { exact: true }).waitFor();
  await expectGoodPage(owner, 'look');
});

test('the pages of the installation', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  const { panel } = place.addresses;

  await owner.goto(`${panel}/new`);
  await owner.getByLabel(words.newSite.address).waitFor();
  await expectGoodPage(owner, 'new site');

  await owner.goto(`${panel}/ai`);
  await owner.getByRole('button', { name: 'Anthropic' }).click();
  await owner.getByLabel(words.ai.workspace).waitFor();
  await expectGoodPage(owner, 'key');
  await owner.keyboard.press('Escape');
  await owner.getByRole('dialog').waitFor({ state: 'hidden' });
  await expectGoodPage(owner, 'ai');

  await owner.goto(`${panel}/people`);
  await owner.getByRole('button', { name: 'Installer' }).click();
  await owner.getByRole('dialog').waitFor();
  await expectGoodPage(owner, 'person');
  await owner.keyboard.press('Escape');
  await owner.getByRole('dialog').waitFor({ state: 'hidden' });
  await expectGoodPage(owner, 'people');

  await owner.goto(`${panel}/history`);
  await owner.getByText(words.history.actions['self.joined']('', '')).first().waitFor();
  await expectGoodPage(owner, 'history');

  await owner.goto(`${panel}/account`);
  await owner.getByRole('button', { name: words.account.addDevice }).click();
  await owner.getByRole('img', { name: words.account.qrCode }).waitFor();
  await expectGoodPage(owner, 'account');

  await owner.goto(`${panel}/backups`);
  await owner.getByRole('button', { name: words.backups.make }).click();
  await owner.getByText(words.backups.making).waitFor();
  await expectGoodPage(owner, 'backups');
});
