// Two people who work on the same thing at the same time.
import type { Page } from '@playwright/test';
import { fillText, join, openText, publish } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

test('nobody overwrites the text of a colleague without knowing', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  async function atTheText(name: string): Promise<Page> {
    const page = await personAt(await place.ownerLink(name));
    await join(page);
    await openText(page, 'Program');
    return page;
  }
  const [ana, radu] = await Promise.all([atTheText('Ana'), atTheText('Radu')]);

  await fillText(ana, { body: 'Textul Anei.' });
  await fillText(radu, { body: 'Textul lui Radu.' });
  await publish(ana);
  await expect(ana.getByText(words.texts.published)).toBeVisible();

  await publish(radu);
  await expect(radu.getByText(words.texts.conflict(2))).toBeVisible();
  await expect(radu.getByLabel(words.texts.body, { exact: true })).toHaveValue('Textul lui Radu.');
  await radu.getByRole('button', { name: words.texts.compare(2) }).click();
  await expect(radu.getByText('Anei.')).toBeVisible();
  await radu.getByRole('button', { name: words.texts.back }).click();
  await radu.getByRole('button', { name: words.texts.overwrite }).click();
  await publish(radu);
  await expect(radu.getByText(words.texts.published)).toBeVisible();

  await ana.reload();
  await expect(ana.getByLabel(words.texts.body, { exact: true })).toHaveValue('Textul lui Radu.');
});
