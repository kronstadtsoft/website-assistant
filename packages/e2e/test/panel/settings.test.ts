import { chatOn } from '../../app/chat.ts';
import { expectGoodPage } from '../../app/checks.ts';
import { createSite, goTo, join, saveSettings } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const { fields } = words.settings;

test('visitors get the new settings at once, and nothing when the assistant is off', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.settings);
  await owner.getByLabel(fields.name).fill('Lin răspunde');
  await saveSettings(owner);

  const visitor = await personAt(place.addresses.site);
  const chat = chatOn(visitor);
  await chat.open();
  await expect(chat.inside.getByRole('heading', { name: 'Lin răspunde' })).toBeVisible();

  await owner.getByRole('button', { name: words.settings.turnOff }).click();
  await owner.getByRole('dialog').getByRole('button', { name: words.settings.turnOff }).click();
  await expect(owner.getByText(words.general.stoppedBody)).toBeVisible();
  // The browser of the first visitor keeps the script for a few minutes.
  const next = await personAt(place.addresses.site);
  await next.waitForLoadState('networkidle');
  await expect(chatOn(next).button).toBeHidden();
});

test('two colleagues can change the settings at the same time', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const ana = await personAt(await place.ownerLink('Ana'));
  const ion = await personAt(await place.ownerLink('Ion'));
  await join(ana);
  await join(ion);
  await goTo(ana, words.general.settings);
  await goTo(ion, words.general.settings);

  await test.step('what each of them changes is kept when it is not the same', async () => {
    await ana.getByLabel(fields.month).fill('7');
    await ion.getByLabel(fields.retentionDays).fill('90');
    await saveSettings(ana);
    await saveSettings(ion);
    await expect(ion.getByLabel(fields.month)).toHaveValue('7');
    await expect(ion.getByLabel(fields.retentionDays)).toHaveValue('90');
  });

  await test.step('the second one decides when both changed the same', async () => {
    await ana.getByLabel(fields.name).fill('Numele Anei');
    await ion.getByLabel(fields.name).fill('Numele lui Ion');
    await saveSettings(ana);
    await ion.getByRole('button', { name: words.settings.save, exact: true }).click();
    await expect(ion.getByText(words.settings.clash(fields.name))).toBeVisible();
    await expect(ion.getByLabel(fields.name)).toHaveValue('Numele lui Ion');
    await ion.getByRole('button', { name: words.settings.saveMine }).click();
    await expect(ion.getByText(words.settings.savedLive)).toBeVisible();
    await ana.reload();
    await expect(ana.getByLabel(fields.name)).toHaveValue('Numele lui Ion');
  });
});

test('nothing wrong can be saved, and nothing is lost without a question', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.settings);
  const origins = owner.getByLabel(fields.origins);
  await origins.fill('nu este un site');
  await owner.getByRole('button', { name: words.settings.save, exact: true }).click();
  await expect(owner.getByText(words.settings.badOrigin('nu este un site'))).toBeVisible();
  await expect(origins).toBeFocused();

  await goTo(owner, words.general.texts);
  await expect(owner.getByText(words.general.leave)).toBeVisible();
  await owner.getByRole('button', { name: words.general.cancel, exact: true }).click();
  await expect(origins).toHaveValue('nu este un site');
  await owner.getByRole('button', { name: words.settings.undo }).click();
  await expect(origins).toHaveValue(place.addresses.site);
});

test('a site that is deleted is gone for the panel, for visitors and for its script', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.settings);
  const name = await owner.getByLabel(fields.name).inputValue();
  // What is not saved must not keep anybody on the page of a site that is gone.
  await owner.getByLabel(fields.month).fill('7');
  await owner.getByRole('button', { name: words.settings.deleteSite }).click();
  const dialog = owner.getByRole('dialog');
  const yes = dialog.getByRole('button', { name: words.settings.deleteYes });
  await expect(dialog.getByLabel(words.settings.deleteName(name))).toBeFocused();
  await expect(yes).toHaveAttribute('aria-disabled', 'true');
  await expectGoodPage(owner, 'delete-site');
  await dialog.getByLabel(words.settings.deleteName(name)).fill(name);
  await yes.click();
  await expect(owner.getByText(words.settings.deleted(name))).toBeVisible();
  await expect(owner.getByRole('heading', { name: words.general.empty })).toBeVisible();

  const visitor = await personAt(place.addresses.site);
  await visitor.waitForLoadState('networkidle');
  await expect(chatOn(visitor).button).toBeHidden();
  // Its name is free again at once.
  await createSite(owner, { name, address: place.addresses.site });
});
