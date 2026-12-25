// What visitors asked and what it cost, month by month.
import { expectGoodPage } from '../../app/checks.ts';
import { join } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';
import { givePastUse, IN_ALL } from './past-use.ts';

test('the use of a site, month by month', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  await givePastUse(place, 'demo');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);

  const later = owner.getByRole('button', { name: words.usage.later });
  await expect(later).toHaveAttribute('aria-disabled', 'true');
  const heading = owner.getByRole('heading', { level: 2 }).last();
  const thisMonth = (await heading.textContent()) ?? '';
  const sent = Promise.withResolvers<null>();
  await owner.route('**/usage?month=*', async (route) => {
    await sent.promise;
    await route.continue();
  });
  await owner.getByRole('button', { name: words.usage.earlier }).click();
  await expect(heading).not.toHaveText(thisMonth);
  // The numbers of one month never stand under the name of another.
  await expect(owner.getByRole('definition')).toHaveCount(0);
  sent.resolve(null);
  await expect(owner.getByRole('definition')).toHaveText(IN_ALL);
  await owner.getByText(words.usage.byDay).click();
  // A day on which only staff asked something has a cost too.
  const newest = owner.getByRole('row').nth(1);
  await expect(newest).toContainText('23');
  await expect(newest).toContainText('1,00 $');
  await owner.getByText(words.usage.byModel).click();
  await expect(owner.getByRole('rowheader', { name: 'Claude Sonnet 5.6' })).toBeVisible();
  await expectGoodPage(owner, 'usage');

  await later.click();
  await expect(heading).toHaveText(thisMonth);
});
