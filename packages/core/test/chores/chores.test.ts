import { describe, expect, it, vi } from 'vitest';
import { must } from '../../src/shared/must.ts';
import { DAY, MINUTE } from '../../src/shared/time.ts';
import { sampleSettings } from '../../testing/index.ts';
import { openShop, SITE } from '../../testing/shop/shop.ts';
import { enter, HOURS, type Visitor, visit, WHEN } from '../../testing/shop/visitor.ts';

/** What is still stored of a visit, also when it does not work any more. */
async function leftOf({ shop, traces }: Visitor): Promise<string[]> {
  const { database } = shop.parts;
  const { entries: chats } = await database.chats.list({ site: SITE }, { limit: 1, now: 0 });
  const { entries: log } = await database.audit.list(null, 1);
  const gone = await shop.deletions.all();
  const found = {
    session: await database.signIn.session('token-ana', 0),
    chat: chats[0],
    trace: await database.traces.get(must(traces[0]).id),
    log: log[0],
    'deleted chat': [...gone.chats][0],
  };
  return Object.entries(found).flatMap(([name, one]) => ((one ?? null) === null ? [] : [name]));
}

describe('the chores', () => {
  it('delete sessions, chats, traces, the log and the names of deleted chats, each at its time', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { deletions, office, parts } = visitor.shop;
    const { database, clock } = parts;
    const start = clock.now();
    await database.traces.save(must(visitor.traces[0]));
    await deletions.noteChat('gone', start);
    const all = ['session', 'chat', 'trace', 'log', 'deleted chat'];
    for (const [after, left] of [
      [DAY - 1, all],
      [DAY, all.slice(1)],
      [30 * DAY - 1, all.slice(1)],
      [30 * DAY, all.slice(2)],
      [30 * DAY + 1, all.slice(3)],
      [365 * DAY, all.slice(3)],
      [365 * DAY + 1, all.slice(4)],
      [366 * DAY, all.slice(4)],
      [367 * DAY, []],
    ] as const) {
      clock.at = start + after;
      await office.chores.run('delete what is old');
      expect({ after, left: await leftOf(visitor) }).toStrictEqual({ after, left });
    }
  });

  it('delete what they can when one part does not work, and then say so', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { parts, office } = visitor.shop;
    parts.clock.at += 400 * DAY;
    vi.spyOn(parts.database.signIn, 'expire').mockRejectedValue(new Error('no sessions today'));
    await expect(office.chores.run('delete what is old')).rejects.toThrow('no sessions today');
    expect(await leftOf(visitor)).toStrictEqual(['session']);
  });

  it('keep a chat for as long as the site says, from its last question', async () => {
    const shop = await openShop(HOURS);
    const { staff, office, parts } = shop;
    await staff.sites.save(SITE, 0, sampleSettings({ retentionDays: 7 }));
    const visitor = await enter(shop);
    await visitor.ask(WHEN, 'a');
    parts.clock.at += 6 * DAY;
    await visitor.ask(WHEN, 'b');
    parts.clock.at += 7 * DAY - 1;
    await office.chores.run('delete what is old');
    expect(await visitor.turns()).toHaveLength(2);
    parts.clock.at += 1;
    await office.chores.run('delete what is old');
    expect(await leftOf(visitor)).not.toContain('chat');
  });

  it('make a backup every night, and delete those that are too old', async () => {
    const { shop } = await visit();
    const { clock } = shop.parts;
    const { chores, backups } = shop.office;
    for (let night = 0; night < 32; night += 1) {
      clock.at += DAY;
      await chores.run('begin a backup');
      await chores.run('go on with backups');
      await chores.run('delete what is old');
    }
    const { complete, making } = await backups.state();
    expect(making).toBe(false);
    expect(complete).toHaveLength(31);
    expect(must(complete[0]).at).toBe(clock.now());
  });

  it('do not begin a backup while one is being made or restored', async () => {
    const { shop } = await visit();
    const { clock, database } = shop.parts;
    await shop.staff.backups.request();
    const asked = await database.jobs.current();
    // A new one would have the name of this moment.
    clock.at += MINUTE;
    await shop.office.chores.run('begin a backup');
    expect(await database.jobs.current()).toStrictEqual(asked);
    await shop.office.chores.run('go on with backups');
    const { complete } = await shop.staff.backups.state();
    const next = await shop.reopen();
    await next.staff.backups.restore(must(complete[0]).name);
    await next.office.chores.run('begin a backup');
    expect(await next.staff.backups.state()).toMatchObject({ making: false });
    expect(await next.staff.backups.state()).toMatchObject({ restoring: { loaded: 0 } });
  });

  it('leave a trace when they did something or failed, and otherwise none', async () => {
    const { shop } = await visit();
    const { database, files } = shop.parts;
    const outcomes: string[] = [];
    const { traces } = database;
    traces.save = async ({ outcome, spans }) => {
      outcomes.push(`${outcome}: ${must(spans[0]).name}`);
    };
    const { chores } = shop.office;
    await chores.run('go on with backups');
    await chores.run('begin a backup');
    files.backups.write = async () => {
      throw new Error('offline');
    };
    await expect(chores.run('go on with backups')).rejects.toThrow('offline');
    expect(outcomes).toStrictEqual(['done: begin a backup', 'failed: go on with backups']);
  });

  it('leave a trace also when it cannot be written down that they are done', async () => {
    const { shop } = await visit();
    const { database, ids } = shop.parts;
    const { chores } = shop.with({ ids: { ...ids, id: () => 'mine' } }).office;
    vi.spyOn(database.chores, 'done').mockRejectedValueOnce(new Error('offline'));
    await expect(chores.run('delete what is old')).rejects.toThrow('offline');
    expect(await database.traces.get('mine')).toMatchObject({
      outcome: 'failed',
      spans: [{ ok: true }, { name: 'failure', ok: false }],
    });
  });

  it('are late when their work fails again and again, although other runs find it taken', async () => {
    const { shop } = await visit();
    const { files, clock } = shop.parts;
    const { chores } = shop.office;
    files.backups.write = async () => {
      throw new Error('offline');
    };
    await chores.run('begin a backup');
    const failures = [];
    for (let minute = 0; minute <= 16; minute += 1) {
      const [run] = await Promise.allSettled([chores.run('go on with backups')]);
      failures.push(run.status);
      clock.at += MINUTE;
    }
    expect(failures.filter((status) => status === 'rejected')).toHaveLength(4);
    expect(await chores.late()).toStrictEqual(['go on with backups']);
  });

  it('say what went wrong first, also when that cannot be written down either', async () => {
    const { shop } = await visit();
    const { traces, audit } = shop.parts.database;
    vi.spyOn(audit, 'expire').mockRejectedValue(new Error('the database is gone'));
    vi.spyOn(traces, 'save').mockRejectedValue(new Error('nobody can write'));
    await expect(shop.office.chores.run('delete what is old')).rejects.toThrow('is gone');
  });
});
