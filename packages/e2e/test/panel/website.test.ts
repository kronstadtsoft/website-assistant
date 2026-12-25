// The assistant reads the website by itself, answers from it, and does not use what staff take away.
import { chatOn } from '../../app/chat.ts';
import { expectGoodPage } from '../../app/checks.ts';
import { goTo, join } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const READING = '*/2 * * * *';
/** The page asks by itself how the reading goes, four times a minute. */
const LATER = { timeout: 20_000 };
const RENTING = 'Închirieri de biciclete | Atelierul Lin';
const QUESTION = 'Cât este garanția pentru o bicicletă închiriată?';

test('a website is read, used, and partly left out', async ({ place, personAt }) => {
  await place.makeSite('empty');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await owner.getByRole('link', { name: words.overview.addWebsite }).click();
  await expect(owner.getByLabel(words.website.address)).toHaveValue(place.addresses.site);
  await expectGoodPage(owner, 'no website');
  await owner.getByRole('button', { name: words.website.start }).click();
  await expect(owner.locator('main').getByText(words.website.soon)).toBeVisible();

  await place.timer(READING);
  const rows = owner.getByRole('row');
  await expect(rows.filter({ hasText: RENTING })).toContainText(words.website.states.read, LATER);
  // An old address of the same page. Its text is not used twice.
  await expect(rows.filter({ hasText: '/pagini/inchirieri.html' })).not.toContainText(
    words.website.states.read,
  );
  await expect(rows.filter({ hasText: '/oferta-de-toamna' })).toContainText(
    words.website.states.missing,
  );
  await expectGoodPage(owner, 'website');

  const visitor = await personAt(place.addresses.site);
  const chat = chatOn(visitor);
  await chat.open();
  await chat.ask(QUESTION);
  await expect(chat.last).toContainText('400 de lei');

  await owner.getByRole('link', { name: RENTING }).click();
  await expect(owner.getByRole('article')).toContainText('De munte');
  await expectGoodPage(owner, 'page of the website');
  await owner.getByRole('button', { name: words.website.takeOut }).click();
  await expect(owner.getByRole('button', { name: words.website.takeBack })).toBeVisible();
  await chat.ask(QUESTION);
  await expect(chat.last).not.toContainText('400 de lei');

  // What the visitor was told leads to the page that it came from. The reasons are open for whoever comes from the list.
  await goTo(owner, words.general.conversations);
  await owner.getByRole('link', { name: QUESTION }).last().click();
  await owner.getByRole('link', { name: words.conversations.seePage }).first().click();
  await expect(owner.getByText(words.website.leftOutBy(['/inchirieri']))).toBeVisible();

  await goTo(owner, words.general.website);
  await owner.getByRole('button', { name: words.website.change }).click();
  const dialog = owner.getByRole('dialog');
  await expect(dialog.getByLabel(words.website.leaveOut)).toHaveValue('/inchirieri');
  await expectGoodPage(owner, 'what is read');
  await dialog.getByRole('button', { name: words.website.stop }).click();
  await dialog.getByRole('button', { name: words.website.stop }).last().click();
  await expect(owner.getByRole('button', { name: words.website.start })).toBeVisible();
});
