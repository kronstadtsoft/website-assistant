// What the panel never does, whatever the network does and whoever is faster.
import type { Page } from '@playwright/test';
import { goTo, invite, join } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const SESSION = '**/api/session';

async function lookAgain(page: Page): Promise<void> {
  await page.evaluate(() => dispatchEvent(new Event('visibilitychange', { bubbles: true })));
}

test('a panel that was closed stays closed while the server cannot be reached', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  const door = page.getByRole('dialog', { name: words.signIn.title });

  await page.context().clearCookies();
  await goTo(page, words.general.conversations);
  await expect(door).toBeVisible();
  for (const status of [503, 'offline'] as const) {
    let failed = 0;
    await page.route(SESSION, async (route) => {
      await (status === 'offline'
        ? route.abort()
        : route.fulfill({ status, json: { error: 'failed' } }));
      failed += 1;
    });
    // It asks when somebody looks at it again, three times. A fourth time comes only after it has taken in that nobody
    // answered.
    await expect(async () => {
      await lookAgain(page);
      expect(failed).toBeGreaterThan(3);
    }).toPass({ timeout: 15_000 });
    await expect(door).toBeVisible();
    await expect(page.locator('.panel')).toHaveCSS('visibility', 'hidden');
    await page.unroute(SESSION);
  }
  await door.getByRole('button', { name: words.signIn.passkey }).click();
  await expect(door).toBeHidden();
});

test('whoever chooses a page before the first one is there arrives where they wanted', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  let answer = (): void => undefined;
  const isChosen = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route('**/api/sites', async (route) => {
    await isChosen;
    await route.continue();
  });
  // The page itself comes only after the sites.
  const sites = page.waitForResponse('**/api/sites');
  await page.route('**/assets/people-page-*.js', async (route) => {
    await sites;
    await route.continue();
  });
  await page.goto(new URL('/', page.url()).href);
  await goTo(page, words.general.people);
  answer();
  await expect(page.getByRole('heading', { name: words.general.people })).toBeVisible();
  await expect(page).toHaveURL(/\/people$/u);
});

test('pressing Enter twice does not lose the link of an invitation', async ({
  place,
  personAt,
}) => {
  const page = await personAt(await place.ownerLink('Ana'));
  await join(page);
  await goTo(page, words.general.people);
  await page.getByRole('button', { name: words.people.invite }).click();
  await page.getByLabel(words.people.name, { exact: true }).fill('Radu');
  const email = page.getByLabel(words.people.email);
  await email.fill('radu@example.com');
  await page.route('**/api/people', async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    await route.continue();
  });
  await email.press('Enter');
  await email.press('Enter');
  const link = page.getByRole('textbox', { name: words.people.linkFor('Radu') });
  await expect(link).toHaveValue(/\/welcome#/u);
  await join(await personAt(await link.inputValue()));
});

test('somebody who may do less than before is led away from what they may not see', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  const role = words.people.roles.administrator;
  const radu = await personAt(await invite(owner, { name: 'Radu', role }));
  await join(radu);
  await goTo(radu, words.general.people);
  await expect(radu.getByRole('heading', { name: words.general.people })).toBeVisible();

  // Whoever still sees the invitation is told that something has changed, and must look again.
  await owner.reload();
  await expect(owner.getByRole('row', { name: 'Radu' })).toContainText(words.people.active);
  await owner.getByRole('button', { name: 'Radu' }).click();
  const person = owner.getByRole('dialog');
  await person.getByRole('radio', { name: words.people.roles.viewer }).check();
  await person.getByRole('button', { name: words.people.roleYes }).click();
  await expect(owner.getByText(words.people.roleChanged)).toBeVisible();

  await radu.reload();
  await expect(radu.getByRole('heading', { name: words.general.overview })).toBeVisible();
  await expect(radu.getByRole('link', { name: words.general.people })).toBeHidden();
});
