// An installation with something in it, and its way through a backup into an empty one.
import type { Piece } from '../../src/backup/backup-store.ts';
import type { Deleted } from '../../src/backup/deletions.ts';
import type { Database } from '../../src/database.ts';
import type { Person } from '../../src/people/roles.ts';
import { DAY } from '../../src/shared/time.ts';
import { everythingIn } from '../everything.ts';
import {
  actOf,
  finishOf,
  givenChat,
  givenOwner,
  givenPerson,
  givenSite,
  givenText,
  JOB,
  NOW,
  SITE,
  turnOf,
} from './given.ts';

/** The run of the timer that has the job in these tests. */
export const RUN = 'run';
export const NOTHING_DELETED = deleted({});

/** What a restore leaves out. */
export function deleted(
  { chats = [], sites = [] }: { chats?: string[]; sites?: string[] },
  now = NOW,
): { deleted: Deleted; now: number } {
  return { deleted: { chats: new Set(chats), sites: new Set(sites) }, now };
}

/** An AI key as it is stored. It never leaves the installation, so no backup has it. */
export const SEALED = 'the-sealed-key';

/** A site with a public text and one answered question, made by Ana. Dan works there too. */
export async function givenInstallation(database: Database): Promise<Person> {
  const ana = await givenSite(database);
  await givenPerson(database, ana, { id: 'dan', role: 'editor' });
  await givenText(database, ana, { id: 'a' });
  const visitor = await givenChat(database);
  await database.chats.begin(visitor, turnOf('t'));
  await database.chats.finish(finishOf('t', 'Acum.'));
  await database.chats.rate(visitor, { turn: 't', helpful: false, now: NOW });
  await database.money.hold({
    site: SITE,
    amount: 30,
    caps: { month: 100, day: 40 },
    now: NOW,
    by: null,
  });
  const key = { provider: 'openai', ending: 'abcd', region: 'world', expected: null } as const;
  await database.aiKeys.save(actOf(ana), { ...key, sealed: SEALED });
  return ana;
}

/** Eva is the owner of an empty installation. */
export async function givenEva(database: Database): Promise<Person> {
  return givenOwner(database, 'eva');
}

export async function beginsRestore(database: Database, person: Person): Promise<void> {
  await database.backup.beginRestore(actOf(person), JOB);
  await database.jobs.take(RUN, NOW, NOW + DAY);
}

/** Every piece twice, as after an interruption. */
export async function loadsInto(
  { backup }: Database,
  pieces: Piece[],
  but = NOTHING_DELETED,
): Promise<void> {
  for (const piece of pieces.flatMap((one) => [one, one])) {
    await backup.load(RUN, { piece, state: piece.table }, but);
  }
}

/** Loads everything that is in the first database into the second one. The last step is still to do. */
export async function restore(
  from: Database,
  to: Database,
  { eva, but }: { eva: Person; but?: typeof NOTHING_DELETED },
): Promise<void> {
  const pieces = await everythingIn(from);
  await beginsRestore(to, eva);
  await loadsInto(to, pieces, but);
}

/** The same with its last step. Gives back who works there now. */
export async function restored(from: Database, to: Database): Promise<Person> {
  const eva = await givenEva(to);
  await restore(from, to, { eva });
  await to.backup.endRestore(RUN, []);
  return eva;
}
