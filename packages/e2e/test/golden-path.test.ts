// The one way through the product that must always work. Read this first to see what the product does.
import { chatOn } from '../app/chat.ts';
import {
  addContact,
  createSite,
  fillText,
  goTo,
  invite,
  join,
  makeBackup,
  openText,
  publish,
} from '../app/staff.ts';
import { expect, test } from '../app/test.ts';
import { panelWords as words } from '../app/words.ts';

const MISSING = 'Reparați și trotinete electrice?';

test('from an empty installation to an assistant that answers, and gets better', async ({
  place,
  personAt,
}) => {
  const { site, chat: chatOrigin } = place.addresses;
  const visitor = await personAt(site);
  const chat = chatOn(visitor);
  const owner = await personAt(await place.ownerLink('Ana'));

  await test.step('the first owner makes a passkey and is in', async () => {
    await join(owner);
    await expect(owner.getByRole('heading', { name: words.general.empty })).toBeVisible();
  });

  await test.step('the owner creates an assistant, and gets the code for the site', async () => {
    // The code is on the test site already, for an assistant with this name.
    await createSite(owner, { name: 'Demo', address: site });
    await expect(owner.getByText(words.overview.missing.nothing)).toBeVisible();
    await goTo(owner, words.general.settings);
    await expect(owner.getByText(`src="${chatOrigin}/embed/demo.js"`)).toBeVisible();
    await addContact(owner, { label: 'Sună-ne', where: '0700 000 000' });
  });

  await test.step('the owner writes the first text and publishes it', async () => {
    await goTo(owner, words.general.texts);
    await expect(owner.getByText(words.texts.noTexts)).toBeVisible();
    await owner.getByRole('link', { name: words.texts.newText }).click();
    const body = 'Suntem deschiși de luni până vineri, între 9:00 și 18:00.';
    await fillText(owner, { title: 'Program', body });
    await publish(owner);
    await expect(owner.getByText(words.texts.published)).toBeVisible();
  });

  await test.step('a visitor gets an answer from it', async () => {
    await visitor.reload();
    await chat.open();
    await chat.ask('Între ce ore sunteți deschiși?');
    await expect(chat.last).toContainText('între 9:00 și 18:00');
  });

  await test.step('the assistant reads the website, and answers from it too', async () => {
    await goTo(owner, words.general.website);
    await owner.getByRole('button', { name: words.website.start }).click();
    await expect(owner.getByRole('button', { name: words.website.change })).toBeVisible();
    await place.timer('*/2 * * * *');
    await chat.ask('Cât este garanția pentru o bicicletă închiriată?');
    await expect(chat.last).toContainText('400 de lei');
  });

  await test.step('what the texts do not say, the assistant does not say either', async () => {
    await chat.ask(MISSING);
    await expect(chat.last.getByRole('link', { name: 'Sună-ne' })).toBeVisible();
  });

  await test.step('the owner sees why, and writes what was missing', async () => {
    await goTo(owner, words.general.conversations);
    await owner.getByRole('link', { name: MISSING }).click();
    await expect(owner.getByText(words.conversations.reasons['not in the texts'])).toBeVisible();
    await owner.getByRole('link', { name: words.conversations.write }).click();
    await fillText(owner, {
      title: 'Trotinete',
      body: 'Reparăm și trotinete electrice, în două zile.',
    });
    await publish(owner);
    await expect(owner.getByText(words.texts.published)).toBeVisible();
  });

  await test.step('whoever asks now gets it', async () => {
    await chat.ask(MISSING);
    await expect(chat.last).toContainText('în două zile');
  });

  await test.step('a colleague gets a link, and may publish texts but not manage people', async () => {
    const link = await invite(owner, { name: 'Radu', role: words.people.roles.editor });
    const editor = await personAt(link);
    await join(editor);
    await openText(editor, 'Trotinete');
    await expect(editor.getByRole('link', { name: words.general.people })).toBeHidden();
    await fillText(editor, { body: 'Reparăm și trotinete electrice, în trei zile.' });
    await publish(editor);
    await expect(editor.getByText(words.texts.published)).toBeVisible();
    await chat.ask(MISSING);
    await expect(chat.last).toContainText('în trei zile');
  });

  await test.step('the assistant has everything it needs', async () => {
    await goTo(owner, words.general.overview);
    await expect(owner.getByText(words.overview.nothingToDo)).toBeVisible();
  });

  await test.step('a backup is made', async () => {
    await makeBackup(owner, place);
  });
});
