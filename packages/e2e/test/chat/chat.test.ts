import { readFile } from 'node:fs/promises';
import { chatOn } from '../../app/chat.ts';
import { expect, test } from '../../app/test.ts';
import { chatWords } from '../../app/words.ts';

const { chat: words, window } = chatWords;
const QUESTION = 'Cât costă o revizie de bicicletă?';

test.beforeEach(async ({ place, page }) => {
  await place.makeSite('with texts');
  await page.goto(place.addresses.site);
});

test('answers with its source, and stays when the visitor goes on', async ({ page }) => {
  const chat = chatOn(page);
  await chat.open();
  await expect(chat.inside.getByText(words.notice)).toBeVisible();
  await chat.inside.getByRole('button', { name: QUESTION }).click();
  await expect(chat.last).toContainText('150 de lei');
  await expect(chat.last.getByRole('link')).toHaveAttribute('href', 'https://example.com/preturi');

  await chat.inside.getByRole('button', { name: window.close }).click();
  await expect(chat.button).toBeFocused();
  await page.reload();
  await chat.open();
  await expect(chat.last).toContainText('150 de lei');
});

test('has everything in reach on a low screen, such as a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 300 });
  const chat = chatOn(page);
  await chat.open();
  await expect(chat.question).toBeInViewport({ ratio: 1 });
  await chat.inside.getByRole('button', { name: QUESTION }).click();
  await expect(chat.last).toContainText('150 de lei');
  await expect(chat.inside.getByRole('button', { name: words.send })).toBeInViewport({ ratio: 1 });
});

test('stays in what the visitor sees while the keyboard of a phone is open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.reload();
  const chat = chatOn(page);
  // Names that the website can use for something of its own.
  await page.evaluate(() => {
    for (const name of ['--top', '--seen', '--covered']) {
      document.documentElement.style.setProperty(name, '80px');
    }
  });
  await chat.open();
  await expect
    .poll(async () => page.getByRole('dialog').boundingBox())
    .toStrictEqual({ x: 0, y: 0, width: 390, height: 700 });
  // What Safari on an iPhone reports then: the page is pushed up, and the keyboard has the lower half.
  await page.evaluate(() => {
    const { visualViewport } = globalThis;
    Object.defineProperties(visualViewport, { offsetTop: { value: 280 }, height: { value: 320 } });
    visualViewport?.dispatchEvent(new Event('resize'));
  });
  await expect
    .poll(async () => page.getByRole('dialog').boundingBox())
    .toStrictEqual({ x: 0, y: 280, width: 390, height: 320 });
  await expect(chat.question).toBeVisible();
  await expect(chat.inside.getByText(words.notice)).toBeInViewport();
});

test('moves nothing for a visitor who asked their device for calm', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Both the page and the chat note what moves in them, from their start.
  await page.addInitScript(() => {
    Element.prototype.animate = () => {
      document.documentElement.dataset['moved'] = 'by a script';
      throw new Error('This visitor wants no motion.');
    };
    for (const kind of ['animationstart', 'transitionrun']) {
      addEventListener(kind, () => {
        document.documentElement.dataset['moved'] = 'by a rule';
      });
    }
  });
  await page.reload();
  const chat = chatOn(page);
  await chat.open();
  await chat.inside.getByRole('button', { name: QUESTION }).click();
  await expect(chat.last).toContainText('150 de lei');
  await expect(chat.inside.locator('html')).not.toHaveAttribute('data-moved');
  await expect(page.locator('html')).not.toHaveAttribute('data-moved');
});

test('has an edge for a visitor with the high contrast of Windows', async ({
  page,
  isMobile,
  browserName,
}) => {
  test.skip(isMobile || browserName === 'webkit', 'there is no such setting');

  await page.emulateMedia({ forcedColors: 'active' });
  const chat = chatOn(page);
  await expect(chat.button).toHaveCSS('border-top-width', '1px');
  await chat.open();
  await expect(page.getByRole('dialog')).toHaveCSS('border-top-width', '1px');
});

test('tells programs which answers a model wrote', async ({ page }) => {
  const chat = chatOn(page);
  const answer = chat.last.locator('[itemtype="https://schema.org/Answer"]');
  await chat.open();
  await chat.ask(QUESTION);
  await expect(answer.locator('[itemprop="text"]')).toContainText('150 de lei');
  await expect(answer.locator('[itemprop="digitalSourceType"]')).toHaveAttribute(
    'href',
    'https://schema.org/TrainedAlgorithmicMediaDigitalSource',
  );

  await chat.ask('Vindeți avioane?');
  await expect(chat.inside.getByRole('article')).toHaveCount(2);
  await expect(chat.last.getByRole('link').first()).toBeVisible();
  // What the team wrote for this case is no answer of a model.
  await expect(answer).toHaveCount(0);
});

test('has the focus as soon as it opens', async ({ page, isMobile, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari waits until the visitor does something in the chat');

  const chat = chatOn(page);
  await chat.open();
  // On a phone the keyboard would cover the chat, so there the field waits for a finger.
  await expect(isMobile ? chat.inside.getByRole('main') : chat.question).toBeFocused();
});

test('has no frame around the conversation on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'on a computer the field has the focus');

  const chat = chatOn(page);
  await chat.open();
  const conversation = chat.inside.getByRole('main');
  await conversation.focus();
  await expect(conversation).toBeFocused();
  await expect(conversation).toHaveCSS('outline-style', 'none');
});

test('works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'there Enter begins a new line');

  const chat = chatOn(page);
  await chat.button.focus();
  await page.keyboard.press('Enter');
  await chat.arrived();
  await page.keyboard.type(QUESTION);
  await expect(chat.question).toHaveValue(QUESTION);
  await page.keyboard.press('Enter');
  await expect(chat.last).toContainText('150 de lei');
  await page.keyboard.press('Escape');
  await expect(chat.button).toBeFocused();
});

test('takes no letter from what has the focus or waits for an answer', async ({ page }) => {
  const chat = chatOn(page);
  const menu = chat.inside.getByRole('button', { name: words.menu });
  await chat.open();
  await chat.ask(QUESTION);
  await menu.focus();
  await page.keyboard.press('a');
  await expect(menu).toBeFocused();

  // In Safari a press gives a button no focus. So here nothing has it, and the menu is open.
  await menu.click();
  await page.keyboard.press('a');
  await expect(chat.question).not.toBeFocused();

  await chat.inside.getByRole('button', { name: words.remove }).click();
  // A press beside the buttons takes the focus from them.
  await chat.inside.getByText(words.removeAsk).click();
  await page.keyboard.press('a');
  await expect(chat.question).not.toBeFocused();
  await expect(chat.question).toHaveValue('');
});

test('can be downloaded by the visitor', async ({ page }) => {
  const chat = chatOn(page);
  await chat.open();
  await chat.ask(QUESTION);
  await expect(chat.last).toContainText('150 de lei');
  const [file] = await Promise.all([page.waitForEvent('download'), chat.choose(words.save)]);
  // Safari's engine on Linux writes no spaces in it.
  expect(file.suggestedFilename()).toMatch(/^Atelierul[ _]Lin\.txt$/u);
  const text = await readFile(await file.path(), 'utf8');
  expect(text).toContain(`${words.you}: ${QUESTION}\n${words.assistant}: `);
  expect(text).toContain('https://example.com/preturi');
});

test('can be deleted by the visitor, and is gone for staff too', async ({ place, page }) => {
  const chat = chatOn(page);
  const { panel } = await place.newOwner('Ana');
  async function questionsThatStaffSee(): Promise<string[]> {
    const listed = await panel.sites[':site'].turns.$get({ param: { site: 'demo' }, query: {} });
    const { entries } = await listed.json();
    return entries.map(({ question }) => question);
  }
  await chat.open();
  await chat.ask(QUESTION);
  await expect(chat.last).toContainText('150 de lei');
  expect(await questionsThatStaffSee()).toStrictEqual([QUESTION]);

  await chat.choose(words.remove);
  await chat.inside.getByRole('button', { name: words.removeYes, exact: true }).click();
  // The questions to begin with are there only while nothing was asked.
  await expect(chat.inside.getByText(words.suggestions)).toBeVisible();
  await expect(chat.inside.getByRole('article')).toHaveCount(0);
  expect(await questionsThatStaffSee()).toStrictEqual([]);

  await page.reload();
  await chat.open();
  await expect(chat.inside.getByText(words.suggestions)).toBeVisible();
  await expect(chat.inside.getByRole('article')).toHaveCount(0);
});

test('keeps the question when the connection is gone', async ({ page, context }) => {
  const chat = chatOn(page);
  await chat.open();
  await context.setOffline(true);
  await chat.ask(QUESTION);
  await expect(chat.last).toContainText(words.offline);
  await context.setOffline(false);
  await chat.last.getByRole('button', { name: words.retry }).click();
  await expect(chat.last).toContainText('150 de lei');
});

test('speaks the other language', async ({ page }) => {
  const chat = chatOn(page);
  await chat.open();
  await chat.choose('English');
  await expect(chat.inside.getByText('I can answer questions about repairs')).toBeVisible();
});
