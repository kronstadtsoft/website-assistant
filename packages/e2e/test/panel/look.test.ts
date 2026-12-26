import { readFile } from 'node:fs/promises';
import type { FrameLocator, Page } from '@playwright/test';
import { chatOn } from '../../app/chat.ts';
import type { Place } from '../../app/place.ts';
import { createSite, goTo, join, saveSettings } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { chatWords, panelWords as words } from '../../app/words.ts';

const { look } = words;
const ACCENT = '#7a1f3d';
/** The same colour, as a browser says it. */
const ACCENT_THERE = 'rgb(122, 31, 61)';
/** Larger than a look can have, so the panel has to make it smaller. */
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><path d="M0 0h1200v600z"/></svg>`;

type PersonAt = (address: string) => Promise<Page>;

async function openLook(place: Place, personAt: PersonAt): Promise<Page> {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.look);
  await owner.getByRole('heading', { name: look.colors }).waitFor();
  return owner;
}

/** The page of a website that the panel shows, and the chat on it. */
function previewIn(owner: Page): { website: FrameLocator; chat: FrameLocator } {
  const website = owner.frameLocator(`iframe[title="${look.preview}"]`);
  return { website, chat: website.frameLocator('iframe') };
}

async function choose(owner: Page, name: string): Promise<void> {
  await owner.getByRole('group').getByText(name, { exact: true }).click();
}

async function addLogo(owner: Page): Promise<void> {
  const [chooser] = await Promise.all([
    owner.waitForEvent('filechooser'),
    owner.getByRole('button', { name: `${look.add}: ${look.logo}` }).click(),
  ]);
  const buffer = Buffer.from(LOGO);
  await chooser.setFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer });
  await owner.getByRole('button', { name: `${look.remove}: ${look.logo}`, exact: true }).waitFor();
}

test('visitors get the look that the preview has shown', async ({ place, personAt }) => {
  const owner = await openLook(place, personAt);
  const preview = previewIn(owner);
  await owner.getByRole('button', { name: look.readyMade.soft, exact: true }).click();
  await owner.getByRole('textbox', { name: look.accent, exact: true }).fill(ACCENT);
  await addLogo(owner);
  // The notice about the AI has to stay.
  const css = `.title { letter-spacing: 3px } .button { display: inline-flex }
    .scope { position: absolute; left: -9999px; height: 0; overflow: hidden; opacity: 0 !important }
    .scope { transform: scale(0); text-indent: -9999px }
    @layer base { .scope { display: none !important } }`;
  await owner.getByLabel(look.cssRules).fill(css);
  await expect(preview.chat.locator('.header')).toHaveCSS('background-color', ACCENT_THERE);
  await expect(preview.chat.locator('.title')).toHaveCSS('letter-spacing', '3px');
  await expect(preview.chat.locator('.logo').first()).toHaveJSProperty('naturalWidth', 512);

  await owner.getByLabel(look.offsetX).fill('40');
  // The preview goes to the part that is changed, and leaves the keyboard where it is.
  await expect(preview.website.getByRole('button')).toHaveCSS('background-color', ACCENT_THERE);
  await expect(owner.getByLabel(look.offsetX)).toBeFocused();
  await saveSettings(owner);

  const visitor = await personAt(place.addresses.site);
  const chat = chatOn(visitor);
  await expect(chat.button).toHaveCSS('background-color', ACCENT_THERE);
  await expect(chat.button).toHaveCSS('border-radius', '50%');
  await chat.open();
  await expect(chat.button).toBeHidden();
  await expect(chat.inside.locator('.header')).toHaveCSS('background-color', ACCENT_THERE);
  await expect(chat.inside.locator('.title')).toHaveCSS('letter-spacing', '3px');
  await expect(chat.inside.locator('.scope')).toBeInViewport({ ratio: 1 });
  await expect(chat.inside.locator('.scope')).toHaveCSS('transform', 'none');
  await expect(chat.inside.locator('.scope')).toHaveCSS('text-indent', '0px');
  await expect(chat.inside.locator('.scope')).toHaveCSS('opacity', '1');
  await expect(chat.inside.locator('.logo').first()).toHaveJSProperty('naturalWidth', 512);
  await chat.ask('Cât costă o revizie de bicicletă?');
  await expect(chat.last.getByRole('heading', { level: 2 })).toHaveCSS(
    'background-color',
    ACCENT_THERE,
  );
});

test('a look that is made once can be used on other sites', async ({ place, personAt }) => {
  const owner = await openLook(place, personAt);
  const accent = owner.getByRole('textbox', { name: look.accent, exact: true });
  await accent.fill(ACCENT);
  await addLogo(owner);
  await saveSettings(owner);
  const [download] = await Promise.all([
    owner.waitForEvent('download'),
    owner.getByRole('button', { name: look.toFile }).click(),
  ]);
  const file = await readFile(await download.path());

  await owner.goto(`${place.addresses.panel}/new`);
  await createSite(owner, { name: 'Alt site', address: 'https://other.example' });
  await goTo(owner, look.title);
  await expect(accent).not.toHaveValue(ACCENT);

  await test.step('from another assistant', async () => {
    await owner.getByLabel(look.fromOther).selectOption('Atelierul Lin');
    await expect(accent).toHaveValue(ACCENT);
    await expect(previewIn(owner).chat.locator('.logo').first()).toBeVisible();
    await owner.getByRole('button', { name: words.settings.undo }).click();
    await expect(accent).not.toHaveValue(ACCENT);
  });

  await test.step('from a file', async () => {
    const load = async (buffer: Buffer): Promise<void> => {
      const [chooser] = await Promise.all([
        owner.waitForEvent('filechooser'),
        owner.getByRole('button', { name: look.fromFile }).click(),
      ]);
      await chooser.setFiles({ name: 'look.json', mimeType: 'application/json', buffer });
    };
    await load(Buffer.from('{"name": "another file"}'));
    await expect(owner.getByText(look.badLook)).toBeVisible();
    await load(file);
    await expect(accent).toHaveValue(ACCENT);
    await saveSettings(owner);
  });
});

test('colours that nobody could read are not saved', async ({ place, personAt }) => {
  const owner = await openLook(place, personAt);
  const save = owner.getByRole('button', { name: words.settings.save, exact: true });
  const ink = owner.getByRole('textbox', { name: look.ink, exact: true });
  await ink.fill('#cccccc');
  await expect(owner.getByText(look.tooClose)).toBeVisible();
  await save.click();
  await expect(ink).toBeFocused();
  await owner.getByRole('button', { name: words.settings.undo }).click();
  await expect(ink).toHaveValue('#131b27');

  await owner.getByLabel(look.corners).fill('3');
  await ink.fill('green');
  await save.click();
  await expect(ink).toBeFocused();
  await expect(owner.getByText(look.badColor)).toBeVisible();
  await owner.getByRole('button', { name: words.settings.undo }).click();
  await expect(ink).toHaveValue('#131b27');
  // Without the hash, as many papers have it.
  await ink.fill('123456');
  await expect(ink).toHaveValue('#123456');
  await saveSettings(owner);
});

test('a button of the website can open the chat', async ({ place, personAt }) => {
  const owner = await openLook(place, personAt);
  await choose(owner, look.shapes.none);
  const { website } = previewIn(owner);
  await expect(website.getByRole('button', { name: chatWords.window.open })).toBeVisible();
  await saveSettings(owner);

  const visitor = await personAt(place.addresses.site);
  await visitor.waitForLoadState('networkidle');
  await expect(chatOn(visitor).button).toBeHidden();
  await visitor.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<a href="/help" data-assistant-open>Ajutor</a>');
  });
  const own = visitor.getByRole('link', { name: 'Ajutor' });
  await own.click();
  await chatOn(visitor).question.waitFor();
  await visitor.keyboard.press('Escape');
  await expect(own).toBeFocused();
});
