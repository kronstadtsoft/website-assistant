// What needs somebody reaches them outside the panel, and the panel says whom it reached.
import { expectGoodPage } from '../../app/checks.ts';
import { goTo, join } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const LOOK_FOR_TROUBLE = '*/5 * * * *';

test('alerts reach a channel and an e-mail address', async ({ place, personAt }) => {
  await place.makeSite('with texts');
  const owner = await personAt(await place.ownerLink('Ana'));
  await join(owner);
  await goTo(owner, words.general.alerts);
  // Nobody has started the timer yet.
  await expect(owner.getByRole('heading', { name: words.alerts.late })).toBeVisible();

  const today = new Date().toISOString().slice(0, 'yyyy-mm-dd'.length);
  await place.data.DB.prepare(
    `insert into model_use
        (workspace, site, day, model, calls, fresh, cache_read, cache_write, out, nano_usd)
      values ('main', 'demo', ?, 'demo', 1, 0, 0, 0, 0, 4900000000)`,
  )
    .bind(today)
    .run();
  await place.timer(LOOK_FOR_TROUBLE);
  expect(place.channel.messages).toStrictEqual([
    expect.stringContaining(`${place.addresses.panel}/sites/demo`),
  ]);
  await owner.reload();
  const alert = owner.getByRole('row', { name: 'Atelierul Lin' });
  await expect(alert).toContainText(words.alerts.states.sent('Ana', ''));
  await expect(alert).toContainText(words.alerts.states.sent(words.alerts.webhook, ''));

  const mine = owner.getByLabel(words.alerts.mine);
  await mine.click();
  await expect(owner.getByText(words.alerts.stopped)).toBeVisible();
  await expect(mine).not.toBeChecked();
  place.channel.answers.push(500);
  await owner.getByRole('button', { name: words.alerts.test }).click();
  await expect(owner.getByText(words.alerts.tested)).toBeVisible();
  const last = owner.getByRole('row').nth(1);
  await expect(last).toContainText(words.alerts.states.waiting(words.alerts.webhook, 'answer 500'));
  await expect(last).not.toContainText('Ana');
  await expectGoodPage(owner, 'alerts');
});
