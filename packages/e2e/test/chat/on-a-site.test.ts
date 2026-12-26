// The chat inside a customer's page. For the browser that is another site, so it guards both from each other.
import { chatOn } from '../../app/chat.ts';
import { expect, test } from '../../app/test.ts';
import { chatWords } from '../../app/words.ts';

const { chat: words, window } = chatWords;
const QUESTION = 'Cât costă o revizie de bicicletă?';

test('a site gets nothing of what was said elsewhere, and keeps its own', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  const { site, chat: address } = place.addresses;
  // First the same address in the same tab, but not inside the page of the customer.
  await page.goto(`${address}/c/demo`);
  await page.getByLabel(words.question).fill(QUESTION);
  await page.getByRole('button', { name: words.send }).click();
  await expect(page.getByRole('article')).toContainText('150 de lei');
  await page.reload();
  await expect(page.getByRole('article')).toContainText('150 de lei');

  await page.goto(site);
  const chat = chatOn(page);
  await chat.open();
  // The questions to begin with are there only while nothing was asked.
  await expect(chat.inside.getByText(words.suggestions)).toBeVisible();
  await expect(chat.inside.getByRole('article')).toHaveCount(0);
  await chat.ask(QUESTION);
  await page.reload();
  await chat.open();
  await expect(chat.last).toContainText('150 de lei');
});

test('a site that is not on the list gets no chat, and its visitors read that', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  // The same page, at another address than the one on the list.
  await page.goto(place.addresses.site.replace('127.0.0.1', 'localhost'));
  const { button } = chatOn(page);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(window.opening)).toBeVisible();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveCSS('outline-style', 'none');
  // The script waits ten seconds for the chat.
  await expect(page.getByText(window.unavailable)).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toBeFocused();
  await expect(dialog).toHaveCSS('outline-style', 'solid');
  await page.getByRole('button', { name: window.close }).click();
  await expect(button).toBeFocused();
});

test('the keyboard is in the window while the chat is on its way', async ({ place, page }) => {
  await place.makeSite('with texts');
  const { promise: arrival, resolve: arrive } = Promise.withResolvers<null>();
  await page.route('**/c/demo?*', async (route) => {
    await arrival;
    await route.continue();
  });
  await page.goto(place.addresses.site);
  await page.addStyleTag({ content: 'body { min-height: 300vh }' });
  const { button, question, arrived } = chatOn(page);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeFocused();
  // Who writes too early loses these letters, but not the window or the place on the page.
  await page.keyboard.type('O zi ');
  await expect(page.getByText(window.opening)).toBeVisible();
  arrive(null);
  await arrived();
  await page.keyboard.type('Bună');
  await expect(question).toHaveValue('Bună');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});

test('a page can have the chat in it, in place of our button', async ({ place, page }) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, inside, last } = chatOn(page);
  const focused = inside.locator(':focus');
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<button data-assistant-ask="Ce program aveți sâmbătă?">Sâmbăta</button><website-assistant></website-assistant>',
    );
  });
  await expect(button).toBeHidden();
  // It loads when the visitor comes near, and not with every page.
  await expect(page.locator('iframe')).toHaveCount(0);
  await page.locator('website-assistant').scrollIntoViewIfNeeded();
  await expect(inside.getByText(words.suggestions)).toBeVisible();
  // Nobody asked for it, so the keyboard stays on the page. And nobody can close a part of a page.
  await expect(focused).toHaveCount(0);
  await expect(inside.getByRole('button', { name: window.close })).toBeHidden();
  await page.getByRole('button', { name: 'Sâmbăta' }).click();
  await expect(last).toContainText('între 10:00 și 14:00');
  await expect(focused).toHaveCount(1);
  await expect(page.locator('iframe')).toBeInViewport({ ratio: 0.9 });

  await page.locator('website-assistant').evaluate((element) => {
    element.remove();
  });
  await button.click();
  await expect(last).toContainText('între 10:00 și 14:00');
});

test('a place that has not loaded yet gets the keyboard when the chat is there', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, inside } = chatOn(page);
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<button data-assistant-open>Scrie-ne</button><div style="height: 3000px"></div><website-assistant></website-assistant>',
    );
  });
  await page.getByRole('button', { name: 'Scrie-ne' }).click();
  await expect(inside.locator(':focus')).toHaveCount(1);
  await expect(page.locator('iframe')).toBeInViewport({ ratio: 0.9 });
});

test('our button is there while the page hides its own place', async ({ place, page }) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, arrived } = chatOn(page);
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<details><summary>Întrebări</summary><website-assistant></website-assistant></details>',
    );
  });
  await expect(button).toBeVisible();
  await button.click();
  await arrived();
  await page.keyboard.press('Escape');
  await page.getByText('Întrebări').click();
  await expect(button).toBeHidden();
  await page.getByText('Întrebări').click();
  await expect(button).toBeVisible();
  await page.locator('website-assistant').evaluate((element) => {
    element.toggleAttribute('hidden', true);
  });
  await page.getByText('Întrebări').click();
  await expect(page.locator('website-assistant')).toBeHidden();
  await expect(button).toBeVisible();
});

test('our button is there while the place is in an accordion without height', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, arrived } = chatOn(page);
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'afterbegin',
      '<div id="answer" style="height: 0; overflow: hidden"><website-assistant></website-assistant></div>',
    );
  });
  const answer = page.locator('#answer');
  await expect(button).toBeVisible();
  await button.click();
  await arrived();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await answer.evaluate((element) => {
    element.style.height = 'auto';
  });
  await expect(button).toBeHidden();
  await answer.evaluate((element) => {
    element.style.height = '0';
  });
  await expect(button).toBeVisible();
});

test('the page stays usable when it gets a place while the window is open', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { open } = chatOn(page);
  await open();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'afterbegin',
      '<button onclick="this.textContent = \'Gata\'">Mai departe</button><website-assistant></website-assistant>',
    );
  });
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Mai departe' }).click();
  await expect(page.getByRole('button', { name: 'Gata' })).toBeVisible();
});

test('a form of the website asks what the visitor wrote in it', async ({ place, page }) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, last, inside } = chatOn(page);
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<form action="/search" data-assistant-ask><input type="checkbox" value="da" checked><input aria-label="Caută"><button>Trimite</button></form>',
    );
  });
  const field = page.getByLabel('Caută');
  await field.fill(QUESTION);
  await field.press('Enter');
  await expect(last.getByRole('heading', { name: QUESTION })).toBeVisible();
  await expect(last).toContainText('150 de lei');
  await expect(field).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Trimite' })).toBeFocused();

  // Now the chat is there already.
  await field.fill('Ce program aveți sâmbătă?');
  await field.press('Enter');
  await expect(last).toContainText('între 10:00 și 14:00');
  await expect(inside.getByRole('article')).toHaveCount(2);
});

test('the website can check its form first, and a link still opens in a new tab', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  await chatOn(page).button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<form data-assistant-ask onsubmit="return false"><input aria-label="Caută"></form><a href="#help" data-assistant-ask="Când?">Ajutor</a>',
    );
    // A new tab would only make this test slower.
    addEventListener('click', (event) => {
      document.body.dataset['taken'] = String(event.defaultPrevented);
      event.preventDefault();
    });
  });
  const field = page.getByLabel('Caută');
  await field.fill('Ce');
  await field.press('Enter');
  await expect(field).toHaveValue('Ce');
  await page.getByRole('link', { name: 'Ajutor' }).click({ modifiers: ['Shift'] });
  await expect(page.locator('body')).toHaveAttribute('data-taken', 'false');
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('the keyboard is on our button when the page has dropped what opened the chat', async ({
  place,
  page,
}) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
  const { button, arrived } = chatOn(page);
  await button.waitFor();
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<a href="/help" data-assistant-open>Ajutor</a>');
  });
  const own = page.getByRole('link', { name: 'Ajutor' });
  await own.click();
  await arrived();
  await own.evaluate((link) => {
    link.remove();
  });
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});
