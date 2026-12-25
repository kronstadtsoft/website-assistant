import { expect, it } from 'vitest';
import type { BackupStore } from '../../src/backup/backup-store.ts';
import type { Database } from '../../src/database.ts';
import { must } from '../../src/shared/must.ts';
import { everythingIn } from '../everything.ts';
import { sampleSettings } from '../samples.ts';
import { actOf, type Current, givenOwner, JOB, NOW, SITE, spentIn } from './given.ts';
import {
  beginsRestore,
  givenEva,
  givenInstallation,
  NOTHING_DELETED,
  RUN,
  restore,
} from './given-backup.ts';

const BACKUP = { ...JOB, name: 'backup' };
const DAN = { id: 'dan', name: 'Dan', email: 'dan@example.test' };
const SPENT = [{ site: SITE, day: '2026-01-31', caps: { day: 5, month: 5 } }];

/** Everything that only the run which has the job may do. */
async function refusesAll(database: Database, run: string): Promise<void> {
  const { backup, jobs } = database;
  const [piece] = await everythingIn(database);
  const loaded = { piece: must(piece), state: 'x' };
  for (const act of [
    async () => backup.load(run, loaded, NOTHING_DELETED),
    async () => backup.endRestore(run, SPENT),
    async () => jobs.save(run, 'x'),
    async () => jobs.leave(run),
    async () => jobs.end(run),
  ]) {
    await expect(act()).rejects.toThrow('changed');
  }
}

export function jobTests(current: Current): void {
  it('one run at a time has the job, and another one after its time', async () => {
    const { main, other } = current();
    const { jobs, backup } = main;
    expect(await jobs.take(RUN, NOW, NOW + 5)).toBeNull();
    await backup.begin(null, JOB);
    expect(await other.jobs.current()).toBeNull();
    const taken = await Promise.all(
      Array.from({ length: 5 }, async (_, index) => jobs.take(`run${index}`, NOW, NOW + 5)),
    );
    expect(taken.filter((job) => job !== 'busy')).toStrictEqual([BACKUP]);
    expect(await jobs.take('second', NOW + 4, NOW + 9)).toBe('busy');
    expect(await jobs.take('second', NOW + 5, NOW + 9)).toStrictEqual(BACKUP);
    await expect(jobs.save(RUN, 'late')).rejects.toThrow('changed');
    await jobs.save('second', 'later');
    expect(await jobs.current()).toStrictEqual({ ...BACKUP, state: 'later' });
  });

  it('a run that lost the job can change nothing any more', async () => {
    const { main } = current();
    await main.backup.begin(null, JOB);
    await main.jobs.take(RUN, NOW, NOW + 5);
    await main.jobs.take('second', NOW + 5, NOW + 9);
    await refusesAll(main, RUN);
    expect(await main.jobs.current()).toStrictEqual(BACKUP);
    expect(await spentIn(main)).toBe(0);
    await main.jobs.end('second');
    expect(await main.jobs.current()).toBeNull();
    await refusesAll(main, 'second');
  });

  it('a run can leave the job to the next one at once', async () => {
    const { main } = current();
    await main.backup.begin(null, JOB);
    await main.jobs.take(RUN, NOW, NOW + 5);
    await main.jobs.leave(RUN);
    await refusesAll(main, RUN);
    expect(await main.jobs.take('second', NOW, NOW + 5)).toStrictEqual(BACKUP);
  });

  it('there is one job at a time, a backup or a restore', async () => {
    const { main } = current();
    const ana = await givenOwner(main);
    const { backup, jobs } = main;
    await backup.begin(null, JOB);
    await expect(backup.begin(null, JOB)).rejects.toThrow('taken');
    await expect(backup.beginRestore(actOf(ana), JOB)).rejects.toThrow('taken');
    await expect(backup.giveUp(actOf(ana), JOB.id)).rejects.toThrow('not found');
    await jobs.take(RUN, NOW, NOW + 5);
    await jobs.end(RUN);
    await backup.beginRestore(actOf(ana), JOB);
    await expect(backup.begin(null, JOB)).rejects.toThrow('restoring');
    await expect(backup.beginRestore(actOf(ana), JOB)).rejects.toThrow('restoring');
    expect(await jobs.current()).toStrictEqual({ ...JOB, name: 'restore' });
  });
}

export function restoreTests(current: Current): void {
  it('remembers how far it is together with each piece', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    const [sites] = await everythingIn(main);
    await beginsRestore(other, await givenEva(other));
    await other.backup.load(RUN, { piece: must(sites), state: 'one' }, NOTHING_DELETED);
    expect(await other.jobs.current()).toStrictEqual({ ...JOB, name: 'restore', state: 'one' });
    const wrong = { piece: { table: 'site', rows: [{ id: null }] }, state: 'two' };
    await expect(other.backup.load(RUN, wrong, NOTHING_DELETED)).rejects.toThrow(/./u);
    expect(await other.jobs.current()).toStrictEqual({ ...JOB, name: 'restore', state: 'one' });
  });

  it('can be given up, and then nothing of it is left, and everything that was there before', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    const eva = await givenEva(other);
    const { entries: before } = await other.audit.list(null, 100);
    await restore(main, other, { eva });
    const { sites, people, backup, audit } = other;

    await backup.giveUp(actOf(eva), JOB.id);
    expect(await sites.list()).toStrictEqual([]);
    expect(await other.chats.read('c', NOW)).toBeNull();
    expect(await people.list()).toMatchObject([{ id: 'eva', admitted: true }]);
    const { entries } = await audit.list(null, 100);
    const known = new Set(before.map(({ id }) => id));
    const added = entries.filter(({ id }) => !known.has(id)).map(({ action }) => action);
    expect(new Set(added)).toStrictEqual(new Set(['restore.started', 'restore.stopped']));
    expect(entries).toHaveLength(before.length + 2);
    expect(await spentIn(other)).toBe(0);
    await refusesAll(other, RUN);
    await sites.create(actOf(eva), { id: SITE, settings: sampleSettings() });
    await expect(backup.giveUp(actOf(eva), JOB.id)).rejects.toThrow('not found');
  });

  it('nobody stops a restore that began after the one that they saw', async () => {
    const { other } = current();
    const eva = await givenEva(other);
    await other.backup.beginRestore(actOf(eva), { ...JOB, id: 'later' });
    await expect(other.backup.giveUp(actOf(eva), JOB.id)).rejects.toThrow('not found');
    expect(await other.jobs.current()).toMatchObject({ id: 'later' });
  });

  it('what an earlier restore brought stays when a later one is given up', async () => {
    const { main, other } = current();
    const eva = await givenEva(other);
    await main.people.addOwner({ ...DAN, link: { hash: 'dan', until: NOW } }, NOW);
    await restore(main, other, { eva });
    await other.backup.endRestore(RUN, []);
    await beginsRestore(other, eva);
    await other.backup.giveUp(actOf(eva), JOB.id);
    expect(await other.people.list()).toMatchObject([{ id: 'dan' }, { id: 'eva' }]);
  });

  it('is loaded only into an installation without sites and chats, by somebody who may', async () => {
    const { main, other } = current();
    const ana = await givenInstallation(main);
    await expect(main.backup.beginRestore(actOf(ana), JOB)).rejects.toThrow('taken');
    const eva = await givenEva(other);
    const stranger = actOf({ ...eva, access: 0 });
    await expect(other.backup.beginRestore(stranger, JOB)).rejects.toThrow('not allowed');
    await other.backup.beginRestore(actOf(eva), JOB);
    await expect(other.backup.giveUp(stranger, JOB.id)).rejects.toThrow('not allowed');
  });

  it('counts as spent what the caps leave of each day, and no more than they leave of the month', async () => {
    const { main, other } = current();
    await givenInstallation(main);
    await restore(main, other, { eva: await givenEva(other) });
    await other.backup.endRestore(RUN, [
      { site: SITE, day: '2026-01-31', caps: { day: 120, month: 150 } },
      { site: SITE, day: '2026-01-30', caps: { day: 120, month: 150 } },
      { site: SITE, day: '2026-01-29', caps: { day: 120, month: 150 } },
    ]);
    expect(await spentIn(other)).toBe(150);
    expect(await other.jobs.current()).toBeNull();
  });

  it.each<Parameters<BackupStore['load']>[1]['piece']>([
    { table: 'secret', rows: [] },
    { table: 'site', rows: [{ id: 'a', 'id) values (1); --': 1 }] },
  ])('refuses what this version does not know: $table', async (piece) => {
    const { main } = current();
    await beginsRestore(main, await givenOwner(main));
    const loaded = main.backup.load(RUN, { piece, state: 'x' }, NOTHING_DELETED);
    await expect(loaded).rejects.toThrow('does not know');
  });
}
