import { describe, expect, it } from 'vitest';
import { type Role, rightsOf } from '../../src/people/roles.ts';
import { must } from '../../src/shared/must.ts';
import { ROLES } from '../../src/shared/values.ts';
import type { Staff } from '../../src/staff/staff.ts';
import { sampleDraft, sampleSettings } from '../../testing/index.ts';
import { samplePicture } from '../../testing/look-files.ts';
import { openShop, type Shop, SITE, TEXT } from '../../testing/shop/shop.ts';
import { visit, WHEN } from '../../testing/shop/visitor.ts';

const EVERYBODY: readonly Role[] = [];
const VIEWERS: readonly Role[] = ['viewer'];
const NOT_IN_CHARGE: readonly Role[] = ['editor', 'viewer'];
const ALL_BUT_OWNERS: readonly Role[] = ['administrator', 'editor', 'viewer'];

const DRAFT = sampleDraft('x');
const { look: LOOK } = sampleSettings();
const PACKED = { websiteAssistantLook: 1, look: LOOK, files: {} } as const;
const DAN = { name: 'Dan', email: 'dan@example.test', role: 'viewer' } as const;
const KEY = {
  key: { secret: 'sk-secret-1234', region: 'world', workspace: null },
  expected: null,
} as const;

/** The names of what is there: a public text, an answered question with its trace, a viewer and a key of Mistral. */
interface Here {
  chat: string;
  trace: string;
  viewer: string;
  keyAddedAt: number;
}
type Work = (staff: Staff, here: Here) => Promise<unknown>;

/** Every operation of the panel, and the roles that it refuses. For the others it works, unless a reason stands here. */
const OPERATIONS: [name: string, refused: readonly Role[], work: Work, otherwise?: string][] = [
  ['see the sites', EVERYBODY, async ({ sites }) => sites.list()],
  ['see what was spent', EVERYBODY, async ({ sites }) => sites.usage(SITE, null)],
  ['add a site', NOT_IN_CHARGE, async ({ sites }) => sites.create('new', sampleSettings())],
  ['save settings', NOT_IN_CHARGE, async ({ sites }) => sites.save(SITE, 0, sampleSettings())],
  ['use older settings', NOT_IN_CHARGE, async ({ sites }) => sites.use(SITE, 0, 1)],
  ['delete a site', ALL_BUT_OWNERS, async ({ sites }) => sites.remove(SITE, 0)],
  ['add a picture', NOT_IN_CHARGE, async ({ looks }) => looks.add(samplePicture())],
  ['see a picture', NOT_IN_CHARGE, async ({ looks }) => looks.file('none'), 'not found'],
  ['take a look along', NOT_IN_CHARGE, async ({ looks }) => looks.pack(LOOK)],
  ['bring a look', NOT_IN_CHARGE, async ({ looks }) => looks.unpack(PACKED)],
  ['see the AI models', EVERYBODY, async ({ ai }) => ai.state()],
  ['add an AI key', NOT_IN_CHARGE, async ({ ai }) => ai.addKey('openai', KEY)],
  [
    'remove an AI key',
    NOT_IN_CHARGE,
    async ({ ai }, { keyAddedAt }) => ai.removeKey('mistral', keyAddedAt),
  ],
  ['see the texts', EVERYBODY, async ({ texts }) => texts.list(SITE)],
  ['read a text', EVERYBODY, async ({ texts }) => texts.read(TEXT)],
  [
    'write a text',
    VIEWERS,
    async ({ texts }) => texts.create({ id: 'new', site: SITE, draft: DRAFT }),
  ],
  ['correct a text', VIEWERS, async ({ texts }) => texts.save(TEXT, 1, DRAFT)],
  ['publish a text', VIEWERS, async ({ texts }) => texts.publish(TEXT, 1, 1)],
  ['withdraw a text', VIEWERS, async ({ texts }) => texts.publish(TEXT, 1, null)],
  [
    'try a question',
    VIEWERS,
    async ({ texts }) => texts.ask({ site: SITE, question: WHEN, instead: null }),
  ],
  ['see the chats', EVERYBODY, async ({ conversations }) => conversations.list({ site: SITE })],
  ['read a chat', EVERYBODY, async ({ conversations }, { chat }) => conversations.read(chat)],
  ['read a trace', EVERYBODY, async ({ conversations }, { trace }) => conversations.trace(trace)],
  ['delete a chat', VIEWERS, async ({ conversations }, { chat }) => conversations.remove(chat)],
  ['see the people', NOT_IN_CHARGE, async ({ people }) => people.list()],
  ['invite somebody', NOT_IN_CHARGE, async ({ people }) => people.invite(DAN)],
  ['reset a sign-in', NOT_IN_CHARGE, async ({ people }, { viewer }) => people.reset(viewer, 1)],
  [
    'change a role',
    NOT_IN_CHARGE,
    async ({ people }, { viewer }) => people.changeRole(viewer, 1, 'editor'),
  ],
  ['remove somebody', NOT_IN_CHARGE, async ({ people }, { viewer }) => people.remove(viewer)],
  ['read the audit log', NOT_IN_CHARGE, async ({ audit }) => audit(null)],
  ['see the backups', ALL_BUT_OWNERS, async ({ backups }) => backups.state()],
  ['ask for a backup', ALL_BUT_OWNERS, async ({ backups }) => backups.request()],
  // They work only in an empty installation. `backup.test.ts` has that.
  ['restore a backup', ALL_BUT_OWNERS, async ({ backups }) => backups.restore('none'), 'not found'],
  ['give up a restore', ALL_BUT_OWNERS, async ({ backups }) => backups.giveUp('none'), 'not found'],
];

async function givenWork(): Promise<{ shop: Shop; here: Here }> {
  const visitor = await visit();
  await visitor.ask(WHEN);
  const { shop } = visitor;
  const trace = must(visitor.traces[0]);
  await shop.parts.database.traces.save(trace);
  await shop.staff.ai.addKey('mistral', KEY);
  const [turn] = await visitor.turns();
  const { person } = await shop.staffAs('viewer');
  const here = {
    chat: must(turn).conversation,
    trace: trace.id,
    viewer: person.id,
    keyAddedAt: shop.parts.clock.now(),
  };
  return { shop, here };
}

async function outcomeOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
    return 'works';
  } catch (error) {
    return error instanceof Error ? error.message : 'unknown';
  }
}

/** What each role gets, in an installation of its own. */
async function outcomesOf(work: Work): Promise<Record<string, string>> {
  const outcomes: Record<string, string> = {};
  for (const role of ROLES) {
    const { shop, here } = await givenWork();
    outcomes[role] = await outcomeOf(work(await shop.staffAs(role), here));
  }
  return outcomes;
}

function expected(refused: readonly Role[], otherwise: string): Record<string, string> {
  return Object.fromEntries(
    ROLES.map((role) => [role, refused.includes(role) ? 'not allowed' : otherwise]),
  );
}

describe(rightsOf, () => {
  const editor = ['read', 'knowledge', 'conversations'];
  const administrator = [...editor, 'exports', 'settings', 'people'];

  it.each([
    ['viewer', ['read']],
    ['editor', editor],
    ['administrator', [...administrator, 'audit']],
    ['owner', [...administrator, 'owners', 'audit', 'backups', 'deletion']],
  ] as const)('tells the panel what the role "%s" may do', (role, rights) => {
    expect(rightsOf({ id: 'me', name: 'Me', role, access: 1 })).toStrictEqual(rights);
  });
});

describe('the roles', () => {
  it.each(OPERATIONS)('who may %s', async (_name, refused, work, otherwise = 'works') => {
    expect(await outcomesOf(work)).toStrictEqual(expected(refused, otherwise));
  });

  it('nothing is changed by somebody who is refused', async () => {
    const shop = await openShop();
    const viewer = await shop.staffAs('viewer');
    await expect(viewer.texts.publish(TEXT, 1, null)).rejects.toThrow('not allowed');
    await expect(viewer.people.remove('ana')).rejects.toThrow('not allowed');
    expect(await shop.publicBodies()).toStrictEqual(['unu']);
    expect(await shop.staff.people.list()).toHaveLength(2);
  });
});
