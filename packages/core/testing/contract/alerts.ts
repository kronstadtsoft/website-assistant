import { expect, it } from 'vitest';
import type { Alert, AlertStore, Audience, Delivered } from '../../src/alerts/alert-store.ts';
import type { Database } from '../../src/database.ts';
import { must } from '../../src/shared/must.ts';
import { DAY, MINUTE } from '../../src/shared/time.ts';
import { actOf, type Current, givenPerson, givenSite, linkOf, NOW, SITE } from './given.ts';

const ALERT: Alert = { id: 'a', kind: 'month cap', site: SITE, detail: '5', at: NOW };
const EVERYBODY: Audience = { roles: ['owner', 'administrator'], webhook: true };
const LATER = NOW + 5 * MINUTE;

/** Which alerts are due, whom they go to, and how often that has failed. */
async function due(
  { alerts }: Database,
  now = NOW,
  {
    most = 9,
    alert = null,
    roles = EVERYBODY.roles,
  }: Partial<Parameters<AlertStore['take']>[0]> = {},
): Promise<string[]> {
  const deliveries = await alerts.take({ now, until: now + 5 * MINUTE, most, roles, alert });
  return deliveries.map(
    ({ alert: { id }, to, failures }) => `${id} ${to?.email ?? 'webhook'} ${failures}`,
  );
}

async function statesOf({ alerts }: Database): Promise<Delivered[]> {
  const [newest] = await alerts.list(1);
  return newest?.deliveries ?? [];
}

/** An owner and an administrator who want alerts, and others who get none. */
async function givenTeam(database: Database): Promise<void> {
  const owner = await givenSite(database);
  await givenPerson(database, owner, { id: 'dan', role: 'administrator' });
  await givenPerson(database, owner, { id: 'eva', role: 'editor' });
  const quiet = await givenPerson(database, owner, { id: 'ion', role: 'owner' });
  await database.people.wantAlerts(actOf(quiet), false);
  const invited = { id: 'oana', name: 'oana', email: 'oana@example.test', role: 'owner' } as const;
  await database.people.invite(actOf(owner), { ...invited, link: linkOf('oana') });
}

export function alertTests(current: Current): void {
  it('wait for everybody who should get them, once each', async () => {
    const { main, other } = current();
    await givenTeam(main);
    await main.alerts.raise([ALERT, { ...ALERT, id: 'b', at: NOW + 1 }], EVERYBODY, null);
    await main.alerts.raise([{ ...ALERT, detail: '7', at: NOW + 9 }], EVERYBODY, null);
    expect(await due(main)).toStrictEqual([
      'a ana@example.test 0',
      'a dan@example.test 0',
      'a webhook 0',
    ]);
    expect(await main.alerts.list(9)).toMatchObject([{ id: 'b' }, ALERT]);
    expect(await main.alerts.list(1)).toMatchObject([{ id: 'b' }]);
    expect(await other.alerts.list(9)).toStrictEqual([]);
    expect(await due(other)).toStrictEqual([]);
  });

  it('go only where the installation can send them, and never to somebody who comes later', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    await main.alerts.raise([ALERT], { roles: [], webhook: false }, null);
    await givenPerson(main, owner, { id: 'dan', role: 'administrator' });
    await main.alerts.raise([ALERT], EVERYBODY, null);
    expect(await main.alerts.list(9)).toStrictEqual([{ ...ALERT, deliveries: [] }]);
    await main.alerts.raise([{ ...ALERT, id: 'b' }], { roles: ['owner'], webhook: false }, null);
    expect(await due(main)).toStrictEqual(['b ana@example.test 0']);
  });

  it('are taken by one run at a time, and again when that one never says what came of them', async () => {
    const { main } = current();
    await givenTeam(main);
    await main.alerts.raise([ALERT], EVERYBODY, null);
    expect(await due(main, NOW, { most: 2 })).toHaveLength(2);
    expect(await due(main)).toHaveLength(1);
    expect(await due(main)).toStrictEqual([]);
    expect(await due(main, LATER)).toStrictEqual([
      'a ana@example.test 0',
      'a dan@example.test 0',
      'a webhook 0',
    ]);
  });

  it('can be taken one by one, and by nobody when there is nobody to tell', async () => {
    const { main } = current();
    await givenTeam(main);
    await main.alerts.raise([ALERT, { ...ALERT, id: 'b' }], EVERYBODY, null);
    const some = { alert: 'b', roles: ['owner'] } as const;
    expect(await due(main, NOW, some)).toStrictEqual(['b ana@example.test 0', 'b webhook 0']);
    expect(await due(main, NOW, { roles: [] })).toStrictEqual(['a webhook 0']);
  });

  it('are sent, tried again or given up', async () => {
    const { main } = current();
    const { alerts } = main;
    await givenTeam(main);
    await alerts.raise([ALERT], EVERYBODY, null);
    const taken = { alert: ALERT, failures: 0, until: LATER };
    const ana = { ...taken, to: { person: 'ana', email: '' } };
    const dan = { ...taken, to: { person: 'dan', email: '' } };
    const hook = { ...taken, to: null };
    await due(main);
    await alerts.close(ana, { error: null, again: null });
    await alerts.close(dan, { error: 'offline', again: NOW + 1 });
    await alerts.close(hook, { error: 'gone', again: null });
    expect(await statesOf(main)).toStrictEqual([
      { id: 'ana', to: 'ana', state: 'sent', error: null },
      { id: 'dan', to: 'dan', state: 'waiting', error: 'offline' },
      { id: 'webhook', to: null, state: 'failed', error: 'gone' },
    ]);
    expect(await due(main, LATER)).toStrictEqual(['a dan@example.test 1']);
    // A run that comes too late changes nothing, also when it took the alert until the same moment.
    const again = { ...dan, failures: 1, until: LATER + 5 * MINUTE };
    await alerts.close(dan, { error: null, again: null });
    await alerts.close({ ...again, failures: 0 }, { error: null, again: null });
    const [, still] = await statesOf(main);
    expect(still).toMatchObject({ to: 'dan', state: 'waiting', error: 'offline' });
    await alerts.close(again, { error: null, again: null });
    const [, then] = await statesOf(main);
    expect(then).toMatchObject({ to: 'dan', state: 'sent', error: null });
  });

  it('are forgotten for somebody who left, or who wants none any more', async () => {
    const { main } = current();
    await givenTeam(main);
    const ana = actOf(must(await main.signIn.byEmail('ana@example.test')));
    const { id: other } = await givenPerson(main, ana.person, {
      id: 'olga',
      role: 'administrator',
    });
    await main.alerts.raise([ALERT], EVERYBODY, null);
    await main.people.remove(ana, { id: 'dan', evenOwner: false });
    const { access } = must(await main.people.read(other));
    await main.people.changeRole(
      { ...ana, id: 'a2' },
      { id: other, expected: access, role: 'viewer' },
    );
    await main.people.wantAlerts({ ...ana, id: 'a3' }, false);
    expect(await due(main)).toStrictEqual(['a webhook 0']);
    expect(await main.people.read('ana')).toMatchObject({ wantsAlerts: false });
  });

  it('are sent at the wish of somebody only while they may ask for it', async () => {
    const { main } = current();
    const owner = await givenSite(main);
    const gone = { ...owner, access: owner.access + 1 };
    await expect(main.alerts.raise([ALERT], EVERYBODY, gone)).rejects.toThrow('not allowed');
    expect(await main.alerts.list(9)).toStrictEqual([]);
    await main.alerts.raise([ALERT], EVERYBODY, owner);
    expect(await main.alerts.list(9)).toHaveLength(1);
  });

  it('go with the site that they are about, and no new one comes for it', async () => {
    const { main } = current();
    const ana = await givenSite(main);
    const both = [ALERT, { ...ALERT, id: 'b', site: null }];
    await main.alerts.raise(both, EVERYBODY, null);
    await main.sites.remove(actOf(ana), { id: SITE, expected: 0 });
    await main.alerts.raise([{ ...ALERT, id: 'c' }], EVERYBODY, null);
    expect(await main.alerts.list(9)).toMatchObject([{ id: 'b' }]);
    expect(await due(main)).toStrictEqual(['b ana@example.test 0', 'b webhook 0']);
    // Nothing is left of the first one, so its name is free.
    await main.alerts.raise([{ ...ALERT, site: null }], EVERYBODY, null);
    expect(await due(main)).toStrictEqual(['a ana@example.test 0', 'a webhook 0']);
  });

  it('are deleted when they are too old', async () => {
    const { main } = current();
    await givenSite(main);
    await main.alerts.raise([ALERT, { ...ALERT, id: 'b', at: NOW + DAY }], EVERYBODY, null);
    expect(await main.alerts.expire(NOW)).toBe(0);
    expect(await main.alerts.expire(NOW + 1)).toBe(1);
    expect(await main.alerts.list(9)).toMatchObject([{ id: 'b' }]);
    expect(await due(main, NOW + DAY)).toStrictEqual(['b ana@example.test 0', 'b webhook 0']);
  });
}

export function choreTests(current: Current): void {
  it('remember when each of them last ended well', async () => {
    const { main, other } = current();
    expect(await main.chores.last()).toStrictEqual({});
    await main.chores.done('look for trouble', NOW);
    await main.chores.done('look for trouble', NOW + 5);
    await main.chores.done('begin a backup', NOW + 7);
    // A run that was slower than the one after it.
    await main.chores.done('look for trouble', NOW + 1);
    expect(await main.chores.last()).toStrictEqual({
      'go on with backups': NOW,
      'read websites': NOW,
      'learn texts': NOW,
      'look for trouble': NOW + 5,
      'delete what is old': NOW,
      'begin a backup': NOW + 7,
    });
    expect(await other.chores.last()).toStrictEqual({});
  });
}
