// What the tests of backups and of restores do with a shop.
import { must } from '../../src/shared/must.ts';
import { SECOND } from '../../src/shared/time.ts';
import type { Shop } from './shop.ts';

/** Takes a backup and returns its name. */
export async function backUp({ staff, office, parts }: Shop): Promise<string> {
  parts.clock.at += SECOND;
  await staff.backups.request();
  await office.backups.work();
  const { complete } = await staff.backups.state();
  return must(complete[0]).name;
}

export async function restoreInto({ staff, office }: Shop, name: string): Promise<void> {
  await staff.backups.restore(name);
  await office.backups.work();
}
