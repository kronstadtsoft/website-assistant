// What staff do again and again in the panel.
import type { Page } from '@playwright/test';
import type { Place } from './place.ts';
import { expect } from './test.ts';
import { panelWords as words } from './words.ts';

/** Uses the link that somebody was given, and arrives on the first page. */
export async function join(page: Page): Promise<void> {
  await page.getByRole('button', { name: words.welcome.makePasskey }).click();
  await page.getByRole('navigation').waitFor();
}

/** Ends on the overview of the new site. */
export async function createSite(
  page: Page,
  { name, address }: { name: string; address: string },
): Promise<void> {
  await page.getByLabel(words.settings.fields.name).fill(name);
  await page.getByLabel(words.newSite.address).fill(address);
  await page.getByRole('button', { name: words.newSite.create }).click();
  await page.getByRole('heading', { name: words.overview.toDo }).waitFor();
}

/** Waits for the answer to this save. The message alone may still be the one of the save before. */
export async function saveSettings(page: Page, button = words.settings.save): Promise<void> {
  const [answer] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === 'PUT' &&
        /\/api\/sites\/[^/]+\/settings$/u.test(response.url()),
    ),
    page.getByRole('button', { name: button, exact: true }).click(),
  ]);
  expect(answer.ok()).toBe(true);
  await page.getByText(words.settings.savedLive).waitFor();
}

/** On the settings of a site. */
export async function addContact(
  page: Page,
  { label, where }: { label: string; where: string },
): Promise<void> {
  await page.getByRole('button', { name: words.settings.addContact }).click();
  await page.getByLabel(words.settings.contactLabel).last().fill(label);
  await page.getByLabel(words.settings.contactWhere).last().fill(where);
  await saveSettings(page);
}

/** Opens the text with this title, or the page for a new one. */
export async function openText(page: Page, title?: string): Promise<void> {
  await goTo(page, words.general.texts);
  await page.getByRole('link', { name: title ?? words.texts.newText, exact: true }).click();
}

export async function fillText(
  page: Page,
  { title, body }: { title?: string; body: string },
): Promise<void> {
  if (title !== undefined) {
    await page.getByLabel(words.texts.title, { exact: true }).fill(title);
  }
  await page.getByLabel(words.texts.body, { exact: true }).fill(body);
}

export async function publish(page: Page): Promise<void> {
  await page.getByRole('button', { name: words.texts.publish, exact: true }).click();
}

/** Opens one of the pages in the menu. */
export async function goTo(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
}

/** Asks for a backup, and lets the timer make it. */
export async function makeBackup(page: Page, { timer }: Pick<Place, 'timer'>): Promise<void> {
  await goTo(page, words.general.backups);
  await page.getByRole('button', { name: words.backups.make }).click();
  await page.getByText(words.backups.making).waitFor();
  await timer('* * * * *');
  await page.reload();
  await page.getByRole('button', { name: words.backups.restore }).waitFor();
}

/** Gives the link that the colleague must open. */
export async function invite(
  page: Page,
  { name, role }: { name: string; role: string },
): Promise<string> {
  await goTo(page, words.general.people);
  await page.getByRole('button', { name: words.people.invite }).click();
  await page.getByLabel(words.people.name, { exact: true }).fill(name);
  await page.getByLabel(words.people.email).fill(`${name.toLowerCase()}@example.com`);
  await page.getByRole('radio', { name: role }).check();
  await page.getByRole('button', { name: words.people.makeLink }).click();
  const link = await page.getByRole('textbox', { name: words.people.linkFor(name) }).inputValue();
  await page.getByRole('button', { name: words.people.done }).click();
  return link;
}
