import { describe, expect, it, vi } from 'vitest';
import { createVault } from '../../src/backup/vault.ts';
import { LEASE } from '../../src/shared/lease.ts';
import { must } from '../../src/shared/must.ts';
import { newKey } from '../../src/shared/seal.ts';
import { DAY, MINUTE, SECOND } from '../../src/shared/time.ts';
import { everythingIn } from '../../testing/index.ts';
import { backUp, restoreInto } from '../../testing/shop/backups.ts';
import { type Shop, SITE } from '../../testing/shop/shop.ts';
import { visit, WHEN } from '../../testing/shop/visitor.ts';

function namesOf({ parts }: Shop, folder: string): string[] {
  return [...parts.files.backups.files.keys()].filter((name) => name.startsWith(folder));
}

/** This write or read waits until the test lets it go on. */
function heldUp<Values extends unknown[], T>(
  work: (...values: Values) => Promise<T>,
): { held: typeof work; begun: Promise<null>; goOn: () => void } {
  const begin = Promise.withResolvers<null>();
  const end = Promise.withResolvers<null>();
  return {
    async held(...values) {
      begin.resolve(null);
      await end.promise;
      return work(...values);
    },
    begun: begin.promise,
    goOn: () => {
      end.resolve(null);
    },
  };
}

type Write = Shop['parts']['files']['backups']['write'];

/** The last file of a backup is written with `last`. */
function lastHeld(write: Write, last: Write): Write {
  return async (name, data) => (name.startsWith('backup/') ? last : write)(name, data);
}

async function chatsIn({ parts }: Shop): Promise<unknown[]> {
  const pieces = await everythingIn(parts.database);
  return pieces.filter(({ table }) => table === 'conversation').flatMap(({ rows }) => rows);
}

/** Asks for a backup, of which the first run writes only one piece. */
async function beginSlowly({ staff, office, parts }: Shop): Promise<void> {
  const { clock, files } = parts;
  const { write } = files.backups;
  vi.spyOn(files.backups, 'write').mockImplementationOnce(async (...file) => {
    clock.at += 2 * MINUTE;
    return write(...file);
  });
  await staff.backups.request();
  expect(await office.backups.work()).toBe(1);
}

describe('a backup', () => {
  it('is made by the timer after somebody asked for it', async () => {
    const { shop } = await visit();
    const { staff, office, parts } = shop;
    expect(await staff.backups.state()).toStrictEqual({
      complete: [],
      making: false,
      restoring: null,
    });
    await staff.backups.request();
    expect(await staff.backups.state()).toMatchObject({ complete: [], making: true });
    expect(await office.backups.work()).toBeGreaterThan(0);
    const at = parts.clock.now();
    const name = new Date(at).toISOString();
    expect(await staff.backups.state()).toMatchObject({ complete: [{ name, at }], making: false });
    expect(await office.backups.work()).toBe(0);
  });

  it('goes on in the next run when it is large, and so does its restore', async () => {
    const { shop, chat } = await visit();
    for (let index = 0; index < 2600; index += 1) {
      await chat.open(SITE, 'ro', 'n');
    }
    await shop.staff.backups.request();
    expect(await shop.office.backups.work()).toBe(50);
    expect(await shop.staff.backups.state()).toMatchObject({ complete: [], making: true });
    // The last step is to say that it is complete.
    const rest = Number(await shop.office.backups.work()) - 1;
    expect(rest).toBeGreaterThan(1);
    const { complete, making } = await shop.staff.backups.state();
    expect(making).toBe(false);

    const next = await shop.reopen();
    const { name } = must(complete[0]);
    await next.staff.backups.restore(name);
    expect(await next.office.backups.work()).toBe(50);
    const restoring = { name, loaded: 50, pieces: 50 + rest };
    expect(await next.staff.backups.state()).toMatchObject({ restoring });
    expect(await next.office.backups.work()).toBe(rest + 1);
    expect(await next.staff.backups.state()).toMatchObject({ restoring: null });
    const before = await chatsIn(shop);
    expect(before).toHaveLength(2601);
    expect(await chatsIn(next)).toStrictEqual(before);
  }, 60_000);

  it('goes on after a run that was interrupted, once that one can be over', async () => {
    const { shop } = await visit();
    const { clock } = shop.parts;
    const files = shop.parts.files.backups;
    const { write } = files;
    await shop.staff.backups.request();
    files.write = async () => {
      throw new Error('offline');
    };
    await expect(shop.office.backups.work()).rejects.toThrow('offline');
    files.write = write;
    expect(await shop.office.backups.work()).toBe('busy');
    clock.at += LEASE;
    expect(await shop.office.backups.work()).toBeGreaterThan(0);
    expect(await shop.staff.backups.state()).toMatchObject({ making: false });
  });

  it('is made by one run at a time, and one that was too slow cannot harm it', async () => {
    const { shop, chat } = await visit();
    const { clock, files } = shop.parts;
    const { work } = shop.office.backups;
    await shop.staff.backups.request();
    const { write } = files.backups;
    const { held, goOn } = heldUp(write);
    const slow = vi.spyOn(files.backups, 'write').mockImplementationOnce(held);
    const first = work();
    await vi.waitFor(() => {
      expect(slow).toHaveBeenCalledOnce();
    });
    expect(await work()).toBe('busy');
    clock.at += LEASE;
    await chat.open(SITE, 'ro', 'n');
    expect(await work()).toBeGreaterThan(1);
    goOn();
    expect(await first).toBe('busy');
    const { complete, making } = await shop.staff.backups.state();
    expect(making).toBe(false);
    const next = await shop.reopen();
    await restoreInto(next, must(complete[0]).name);
    expect(await chatsIn(next)).toHaveLength(2);
  });

  it('that took longer than backups are kept does not delete itself', async () => {
    const { shop } = await visit();
    await beginSlowly(shop);
    shop.parts.clock.at += 40 * DAY;
    await shop.office.backups.work();
    const { complete } = await shop.staff.backups.state();
    await restoreInto(await shop.reopen(), must(complete[0]).name);
    expect(complete).toHaveLength(1);
  });

  it('begins again when its key has changed, so that all of it has the same one', async () => {
    const { shop } = await visit();
    await beginSlowly(shop);
    const changed = shop.with({ backupKey: newKey() });
    await changed.office.backups.work();
    const { complete } = await changed.staff.backups.state();
    // Under another name, also when the clock has not moved on, because the first run may still write.
    const names = [...shop.parts.files.backups.files.keys()].map((name) => name.split('/')[0]);
    expect(new Set(names).size).toBe(2);
    const next = await changed.reopen();
    await restoreInto(next, must(complete[0]).name);
    expect(await next.staff.sites.list()).toHaveLength(1);
  });

  it('is not spoiled by a late run that still has the key from before', async () => {
    const { shop } = await visit();
    await beginSlowly(shop);
    const { files, clock } = shop.parts;
    const late = heldUp(files.backups.write);
    // It stops just before it says that all is there.
    const lateFiles = { ...files.backups, write: lastHeld(files.backups.write, late.held) };
    const lateRun = shop.with({ files: { ...files, backups: lateFiles } }).office.backups.work();
    await late.begun;
    clock.at += LEASE;
    const changed = shop.with({ backupKey: newKey() });
    await changed.office.backups.work();
    late.goOn();
    await lateRun;
    const next = await changed.reopen();
    const { complete } = await next.staff.backups.state();
    expect(complete).toHaveLength(2);
    await restoreInto(next, must(complete[0]).name);
    expect(await next.staff.sites.list()).toHaveLength(1);
  });

  it('is made in short runs, and each one begins where the last one stopped', async () => {
    const { shop } = await visit();
    const { clock, files } = shop.parts;
    const { write } = files.backups;
    // As slow as a day on which nothing works.
    files.backups.write = async (...file) => {
      clock.at += 40 * SECOND;
      return write(...file);
    };
    await shop.staff.backups.request();
    expect(await shop.office.backups.work()).toBe(2);
    expect(await shop.office.backups.work()).toBe(2);
    // Even slower than a whole run may be.
    clock.at += LEASE;
    const { backup } = shop.parts.database;
    const { read } = backup;
    backup.read = async (after) => {
      clock.at += 2 * MINUTE;
      return read(after);
    };
    expect(await shop.office.backups.work()).toBe(1);
    expect(await shop.staff.backups.state()).toMatchObject({ making: true });
  });

  it('is encrypted, and no piece can take the place of another', async () => {
    const visitor = await visit();
    await visitor.ask(WHEN);
    const { shop } = visitor;
    const first = await backUp(shop);
    const second = await backUp(shop);
    const { files } = shop.parts.files.backups;
    for (const file of files.values()) {
      expect(new TextDecoder().decode(file)).not.toMatch(/deschi|example/u);
    }
    const wrongKey = createVault(shop.parts.files.backups, newKey());
    await expect(wrongKey.contents(first)).rejects.toThrow(/./u);
    const [other = ''] = namesOf(shop, `backup-pieces/${first}`);
    const [name = ''] = namesOf(shop, `backup-pieces/${second}`);
    files.set(name, must(files.get(other)));
    const next = await shop.reopen();
    await next.staff.backups.restore(second);
    await expect(next.office.backups.work()).rejects.toThrow(/./u);
    expect(await next.staff.sites.list()).toStrictEqual([]);
  });

  it('is deleted after 30 days with all its pieces, once there is a newer one', async () => {
    const { shop } = await visit();
    const { clock, files } = shop.parts;
    const old = await backUp(shop);
    clock.at += 31 * DAY;
    await shop.staff.backups.request();
    vi.spyOn(files.backups, 'write').mockRejectedValueOnce(new Error('offline'));
    await expect(shop.office.backups.work()).rejects.toThrow('offline');
    expect(namesOf(shop, 'backup/')).toStrictEqual([`backup/${old}`]);
    clock.at += LEASE;
    await shop.office.backups.work();
    const recent = await backUp(shop);
    expect(namesOf(shop, 'backup/')).toHaveLength(2);
    expect(namesOf(shop, 'backup/')).toContain(`backup/${recent}`);
    expect(namesOf(shop, `backup-pieces/${old}`)).toStrictEqual([]);
    expect(namesOf(shop, `backup-pieces/${recent}`)).not.toHaveLength(0);
  });
});
