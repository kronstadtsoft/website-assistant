import { describe, expect, it, vi } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY, HOUR, MINUTE } from '../../src/shared/time.ts';
import { CHORES } from '../../src/shared/values.ts';
import { ADDRESS, testWebsite } from '../../testing/index.ts';
import { withMailbox } from '../../testing/shop/mailbox.ts';
import { SITE } from '../../testing/shop/shop.ts';
import { visit, WHEN } from '../../testing/shop/visitor.ts';

const EMAIL = 'ana@example.test';

describe('alerts', () => {
  it('stay silent while everything works', async () => {
    const visitor = await visit();
    const { look } = await withMailbox(visitor.shop);
    await visitor.ask(WHEN);
    expect(await look()).toBe(0);
  });

  it('say that answers fail, and again after a while if they still do', async () => {
    const visitor = await visit(() => {
      throw new Error('overloaded');
    });
    const { shop, arrived, look } = await withMailbox(visitor.shop);
    const { clock } = shop.parts;
    async function fail(): Promise<void> {
      for (const turn of ['a', 'b', 'c']) {
        await visitor.ask(WHEN, `${turn}${clock.at}`);
      }
    }
    await visitor.ask(WHEN, 'a');
    await visitor.ask(WHEN, 'b');
    expect(await look()).toBe(0);
    await visitor.ask(WHEN, 'c');
    expect(await look()).toBe(2);
    expect(arrived[0]).toContain('Multe întrebări se încheie cu eroare');
    clock.at += HOUR;
    await fail();
    expect(await look()).toBe(0);
    clock.at += 6 * HOUR;
    expect(await look()).toBe(0);
    await fail();
    expect(await look()).toBe(2);
  });

  it('say that the model cannot be used, but not for an assistant that is off', async () => {
    const { shop: before } = await visit();
    // Such as after an update, when a provider has withdrawn the model.
    const providers = { ...before.parts.providers, connect: () => null };
    const { shop, arrived, look } = await withMailbox(before, { providers });
    expect(await look()).toBe(2);
    expect(arrived[0]).toContain('nu poate folosi modelul AI');
    shop.parts.clock.at += DAY;
    const [site] = await shop.staff.sites.list();
    await shop.staff.sites.use(SITE, must(site).decided, null);
    expect(await look()).toBe(0);
  });

  it('say once that the website cannot be read, when it has been away for two days', async () => {
    const { shop, messages, look } = await withMailbox((await visit()).shop, {
      reader: testWebsite({ [ADDRESS]: { state: 'failed' } }),
    });
    const { clock } = shop.parts;
    await shop.staff.website.save(SITE, 0, { address: ADDRESS, leaveOut: [], rhythm: 'day' });
    await shop.office.chores.run('read websites');
    clock.at += 2 * DAY - 1;
    expect(await look()).toBe(0);
    clock.at += 1;
    expect(await look()).toBe(2);
    expect(must(messages[0]).text).toContain('nu a mai putut citi nicio pagină a site-ului');
    clock.at += DAY;
    expect(await look()).toBe(0);
  });

  it('say which chore no longer ends well', async () => {
    const { shop, messages } = await withMailbox((await visit()).shop);
    const { clock, files } = shop.parts;
    const { chores } = shop.office;
    expect(await chores.late()).toStrictEqual(CHORES);
    await chores.run('look for trouble');
    expect(await chores.late()).toStrictEqual([]);
    expect(messages).toHaveLength(0);
    files.backups.write = async () => {
      throw new Error('offline');
    };
    await chores.run('begin a backup');
    clock.at += 15 * MINUTE;
    await expect(chores.run('go on with backups')).rejects.toThrow('offline');
    await chores.run('look for trouble');
    expect(messages).toHaveLength(0);
    clock.at += 1;
    expect(await chores.late()).toStrictEqual(['go on with backups']);
    await chores.run('look for trouble');
    expect(messages).toHaveLength(2);
    expect(messages[0]?.text).toContain('\n\nhttps://panel.example.com/alerts');
    expect(messages[0]?.text).toContain('crearea sau restaurarea copiilor de siguranță');
  });

  it('do not blame the chores when the timer stood still, unless they stay late', async () => {
    const { shop, messages } = await withMailbox((await visit()).shop);
    const { chores } = shop.office;
    await chores.run('look for trouble');
    shop.parts.clock.at += HOUR;
    await chores.run('look for trouble');
    expect(messages).toHaveLength(0);
    await chores.run('look for trouble');
    // Of backups and of websites, each by e-mail and in the channel.
    expect(messages).toHaveLength(4);
  });

  it('are tried again with longer and longer pauses, and then given up', async () => {
    const { shop, broken, look } = await withMailbox((await visit()).shop);
    const { clock } = shop.parts;
    broken.why = 'E_DELIVERY_FAILED';
    await shop.staff.alerts.test();
    const states: string[] = [];
    for (const pause of [5, 20, 80, 320]) {
      clock.at += pause * MINUTE - 1;
      await look();
      const early = must((await shop.staff.alerts.state()).newest.at(-1));
      clock.at += 1;
      await look();
      states.push(early.deliveries.map(({ state }) => state).join(' '));
    }
    expect(states).toStrictEqual(Array.from({ length: 4 }, () => 'waiting waiting'));
    const { newest } = await shop.staff.alerts.state();
    const error = 'E_DELIVERY_FAILED';
    expect(newest.at(-1)).toMatchObject({
      kind: 'test',
      deliveries: [
        { state: 'failed', error },
        { state: 'failed', error },
      ],
    });
  });

  it('leave a trace of every try, also of one that failed', async () => {
    const { shop, broken, look } = await withMailbox((await visit()).shop);
    const { database, clock } = shop.parts;
    broken.why = 'offline';
    await shop.staff.alerts.test();
    const save = vi.spyOn(database.traces, 'save');
    await look();
    expect(save).not.toHaveBeenCalled();
    clock.at += 5 * MINUTE;
    await look();
    expect(save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ spans: [expect.objectContaining({ fields: { count: 2 } })] }),
    );
  });

  it('lose none of their tries when a run is interrupted', async () => {
    const { shop, broken, look } = await withMailbox((await visit()).shop);
    const { database, clock } = shop.parts;
    broken.why = 'offline';
    await shop.staff.alerts.test();
    const [newest] = (await shop.staff.alerts.state()).newest;
    expect(newest).toMatchObject({ deliveries: [{ state: 'waiting' }, { state: 'waiting' }] });
    clock.at += 5 * MINUTE;
    // It takes them, and never says what came of them.
    vi.spyOn(database.alerts, 'close').mockRejectedValueOnce(new Error('gone'));
    vi.spyOn(database.alerts, 'close').mockRejectedValueOnce(new Error('gone'));
    await expect(look()).rejects.toThrow('gone');
    for (const pause of [5, 20, 80]) {
      clock.at += pause * MINUTE;
      await look();
    }
    broken.why = null;
    clock.at += 320 * MINUTE;
    expect(await look()).toBe(2);
  });

  it('of a colleague who tries them do not wait for older ones', async () => {
    const { shop, arrived } = await withMailbox((await visit()).shop);
    const { database, clock } = shop.parts;
    const old = { kind: 'no model', site: SITE, detail: null, at: clock.now() - DAY } as const;
    const many = Array.from({ length: 20 }, (_, index) => ({ ...old, id: `old-${index}` }));
    await database.alerts.raise(many, { roles: ['owner'], webhook: true }, null);
    await shop.staff.alerts.test();
    expect(arrived.toSorted()).toStrictEqual([
      `${EMAIL}: Alertă de probă`,
      'webhook: Alertă de probă',
    ]);
  });

  it('arrive in the end when the mail server comes back', async () => {
    const { shop, arrived, broken, look } = await withMailbox((await visit()).shop);
    broken.why = 'offline';
    await shop.staff.alerts.test();
    expect(arrived).toStrictEqual([]);
    broken.why = null;
    shop.parts.clock.at += 5 * MINUTE;
    expect(await look()).toBe(2);
    expect(arrived).toContain(`${EMAIL}: Alertă de probă`);
  });
});

describe('the alerts in the panel', () => {
  it('say where they go, and let everybody decide about their own e-mail', async () => {
    const { shop, arrived } = await withMailbox((await visit()).shop);
    const dan = await shop.staffAs('administrator');
    const channels = { email: true, webhook: true };
    expect(await dan.alerts.state()).toStrictEqual({
      channels,
      wanted: true,
      late: CHORES,
      newest: [],
    });
    await shop.staff.alerts.want(false);
    await dan.alerts.test();
    expect(arrived.toSorted()).toStrictEqual([
      expect.stringMatching(/^id-.*@example\.test: Alertă de probă$/u),
      'webhook: Alertă de probă',
    ]);
    expect(await shop.staff.alerts.state()).toMatchObject({
      wanted: false,
      newest: [{ kind: 'test', deliveries: [{ state: 'sent' }, { to: null, state: 'sent' }] }],
    });
  });

  it('say when nothing can be sent', async () => {
    const { shop } = await visit();
    await shop.staff.alerts.test();
    const { channels, newest } = await shop.staff.alerts.state();
    expect(channels).toStrictEqual({ email: false, webhook: false });
    expect(newest).toMatchObject([{ deliveries: [] }]);
  });
});
