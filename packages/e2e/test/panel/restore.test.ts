import { chatOn } from '../../app/chat.ts';
import { goTo, join, makeBackup } from '../../app/staff.ts';
import { expect, test } from '../../app/test.ts';
import { panelWords as words } from '../../app/words.ts';

const EVERY_MINUTE = '* * * * *';
const QUESTION = 'Cât costă o revizie de bicicletă?';

test('a lost database comes back from a backup, and nothing is public until the owner says so', async ({
  place,
  personAt,
}) => {
  await place.makeSite('with texts');
  const { site } = place.addresses;

  await test.step('the owner makes a backup', async () => {
    const owner = await personAt(await place.ownerLink('Ana'));
    await join(owner);
    await makeBackup(owner, place);
  });

  await place.loseDatabase();
  const owner = await personAt(await place.ownerLink('Ana'));

  await test.step('a new owner restores it from the first page', async () => {
    await join(owner);
    await expect(owner.getByRole('heading', { name: words.general.empty })).toBeVisible();
    await owner.getByRole('button', { name: words.backups.restore }).click();
    const question = owner.getByRole('dialog');
    await question.getByRole('button', { name: words.backups.restore }).click();
    await expect(owner.getByRole('button', { name: words.backups.giveUp })).toBeVisible();
    await place.timer(EVERY_MINUTE);
  });

  await test.step('the texts and the assistant wait for a decision', async () => {
    // The page asks by itself how far it is, every ten seconds.
    const notice = owner.getByText(words.general.stoppedAfterRestore);
    await expect(notice).toBeVisible({ timeout: 15_000 });
    const visitor = await personAt(site);
    const script = visitor.waitForResponse(`${place.addresses.chat}/embed/demo.js`);
    await visitor.reload();
    expect((await script).status()).toBe(404);
    await expect(chatOn(visitor).button).toBeHidden();
    await goTo(owner, words.general.texts);
    await owner.getByRole('button', { name: words.texts.publishAll }).click();
    await expect(owner.getByText(words.texts.publishedAll)).toBeVisible();
    await owner.getByRole('button', { name: words.general.startWithThese }).click();
    await expect(notice).toBeHidden();
  });

  await test.step('the assistant is back, with no money left this month', async () => {
    const visitor = await personAt(site);
    const chat = chatOn(visitor);
    await chat.open();
    await chat.ask(QUESTION);
    await expect(chat.last.getByRole('link', { name: 'Sună-ne' })).toBeVisible();
    await expect(chat.last).not.toContainText('150 de lei');
    await goTo(owner, words.general.conversations);
    await owner.getByRole('link', { name: QUESTION }).click();
    await expect(owner.getByText(words.conversations.reasons.budget)).toBeVisible();
  });
});
