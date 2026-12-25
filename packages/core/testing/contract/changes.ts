// Every change that staff can make, in an installation where all of them work.
import type { Act, AuditAction } from '../../src/audit/audit.ts';
import type { Database } from '../../src/database.ts';
import type { Person } from '../../src/people/roles.ts';
import { everythingIn } from '../everything.ts';
import { sampleDraft, sampleSettings, sampleWebsite } from '../samples.ts';
import {
  actOf,
  FIRST,
  finishOf,
  givenChat,
  givenOwner,
  givenPerson,
  givenText,
  JOB,
  joins,
  linkOf,
  NOW,
  ownActOf,
  SITE,
  turnOf,
  visitorOf,
} from './given.ts';
import { TRACE } from './traces.ts';

type Change = (database: Database, act: Act) => Promise<void>;
/** Makes what is there before the change, and gives back who makes the change. */
type Given = (database: Database) => Promise<Person>;

const settings = sampleSettings();
const draft = sampleDraft('nou');
const key = {
  provider: 'openai',
  ending: '1234',
  region: 'eu',
  sealed: 'abc',
  expected: null,
} as const;
const NEW = { id: 'new', name: 'New', email: 'new@example.test', role: 'viewer' } as const;

/** An owner who has not used their link yet. */
export const FAY: Person = { id: 'fay', name: 'fay', role: 'owner', access: 0 };

/** Ana and Eva are owners who have signed in, and Fay is not in yet. */
export async function givenOwners(database: Database): Promise<Person> {
  const { id, name } = FAY;
  await database.people.addOwner({ id, name, email: 'fay@example.test', link: linkOf(id) }, NOW);
  await givenOwner(database, 'eva');
  return givenOwner(database);
}

/** The owners, Dan who can read, and something of everything. Ana has two passkeys. */
export async function givenEverything(database: Database): Promise<Person> {
  const ana = await givenOwners(database);
  await database.signIn.linkDevice(ownActOf(ana), linkOf('phone'));
  await joins(database, ana, 'phone');
  await givenPerson(database, ana, { id: 'dan', role: 'viewer' });
  await database.sites.create(actOf(ana), { id: SITE, settings });
  await givenText(database, ana, { id: 'a' });
  await database.websites.save(actOf(ana), { site: SITE, expected: 0, settings: sampleWebsite() });
  await database.aiKeys.save(actOf(ana), key);
  await database.chats.begin(await givenChat(database), turnOf('t'));
  await database.chats.finish(finishOf('t', 'Acum.'));
  await database.money.hold({
    site: SITE,
    amount: 5,
    caps: { month: 9, day: 9 },
    now: NOW,
    by: null,
  });
  await database.traces.save(TRACE);
  return ana;
}

async function givenRestore(database: Database): Promise<Person> {
  const ana = await givenOwners(database);
  await database.backup.beginRestore(actOf(ana), JOB);
  return ana;
}

/** What people do for themselves while they sign in is no change by staff. The compiler asks for all the others. */
type StaffAction = Exclude<AuditAction, 'self.joined' | 'self.signed-in'>;

const AT_WORK: Record<Exclude<StaffAction, 'restore.started' | 'restore.stopped'>, Change> = {
  'site.created': async ({ sites }, act) => sites.create(act, { id: 'b', settings }),
  'site.saved': async ({ sites }, act) => sites.save(act, { id: SITE, expected: 0, settings }),
  'site.on': async ({ sites }, act) => sites.use(act, { id: SITE, version: 1, expected: 0 }),
  'site.off': async ({ sites }, act) => sites.use(act, { id: SITE, version: null, expected: 0 }),
  'site.deleted': async ({ sites }, act) => sites.remove(act, { id: SITE, expected: 0 }),
  'ai-key.added': async ({ aiKeys }, act) => aiKeys.save(act, { ...key, provider: 'mistral' }),
  'ai-key.removed': async ({ aiKeys }, act) => aiKeys.remove(act, 'openai', NOW),
  'text.created': async ({ texts }, act) => texts.create(act, { id: 'b', site: SITE, draft }),
  'text.saved': async ({ texts }, act) => texts.save(act, { id: 'a', expected: 1, draft }),
  'text.published': async ({ texts }, act) =>
    texts.publish(act, { id: 'a', revision: 1, expected: 1 }),
  'text.withdrawn': async ({ texts }, act) =>
    texts.publish(act, { id: 'a', revision: null, expected: 1 }),
  'website.saved': async ({ websites }, act) =>
    websites.save(act, { site: SITE, expected: 1, settings: sampleWebsite() }),
  'website.removed': async ({ websites }, act) =>
    websites.save(act, { site: SITE, expected: 1, settings: null }),
  'website.read': async ({ websites }, act) => websites.readNow(act, { site: SITE, expected: 1 }),
  'conversation.deleted': async ({ chats }, act) => chats.remove(act, 'c'),
  'conversations.exported': async ({ chats }, act) => {
    await chats.export(act, { site: SITE }, FIRST);
  },
  'backup.requested': async ({ backup }, act) => backup.begin(act, JOB),
  'person.invited': async ({ people }, act) => people.invite(act, { ...NEW, link: linkOf('new') }),
  'person.reset': async ({ people }, act) =>
    people.reset(act, { id: 'dan', expected: 1, link: linkOf('new') }),
  'person.role': async ({ people }, act) =>
    people.changeRole(act, { id: 'dan', expected: 1, role: 'editor' }),
  'person.removed': async ({ people }, act) => people.remove(act, { id: 'dan', evenOwner: false }),
  'self.device-linked': async ({ signIn }, act) =>
    signIn.linkDevice({ ...act, session: 'ana' }, linkOf('new')),
  'self.passkey-removed': async ({ signIn }, act) =>
    signIn.removePasskey({ ...act, session: 'ana' }, 'phone'),
  'self.alerts': async ({ people }, act) => people.wantAlerts(act, false),
};

type Row = [action: string, change: Change, given: Given];

/** All that is refused during a restore. */
export const BLOCKED: Row[] = [
  ...Object.entries(AT_WORK).map(([action, change]): Row => [action, change, givenEverything]),
  ['restore.started', async ({ backup }, act) => backup.beginRestore(act, JOB), givenOwners],
];
export const CHANGES: Row[] = [
  ...BLOCKED,
  ['restore.stopped', async ({ backup }, act) => backup.giveUp(act, JOB.id), givenRestore],
];

/** All that is stored, also what a backup leaves out. */
export async function pictureOf(database: Database): Promise<Record<string, unknown>> {
  const { people, signIn, chats, aiKeys, traces, jobs, websites } = database;
  return {
    pieces: await everythingIn(database),
    people: await people.list(),
    passkeys: await signIn.passkeysOf('ana'),
    session: await signIn.session('token-ana', NOW),
    chat: await chats.ofVisitor(visitorOf('c'), NOW),
    keys: await aiKeys.sealed(),
    trace: await traces.get(TRACE.id),
    job: await jobs.current(),
    website: await websites.read(SITE, NOW),
    pages: await websites.pages(SITE, NOW),
  };
}
