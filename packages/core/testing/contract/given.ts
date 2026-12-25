import type { Act } from '../../src/audit/audit.ts';
import type { Finish, NewTurn, Visitor } from '../../src/chat/chat-store.ts';
import type { Conversation, ModelCost } from '../../src/chat/turn.ts';
import type { Database } from '../../src/database.ts';
import type { Draft } from '../../src/knowledge/draft.ts';
import { inOrder, type PublishedText } from '../../src/knowledge/text-store.ts';
import type { Person, Role } from '../../src/people/roles.ts';
import type { NewSession, OwnAct, Passkey } from '../../src/people/sign-in-store.ts';
import { must } from '../../src/shared/must.ts';
import { DAY, dayOf } from '../../src/shared/time.ts';
import type { SiteSettings } from '../../src/site/settings.ts';
import { sampleDraft, sampleRecord, sampleSettings } from '../samples.ts';

/** Two empty workspaces in the same database. */
export interface Databases {
  main: Database;
  other: Database;
}
/** The databases of the test that is running. */
export type Current = () => Databases;

/** A backup or a restore. */
export const JOB = { id: 'job', state: 'state' };
export const NOW = Date.UTC(2026, 0, 31, 23, 59);
/** The first page of a list, as it is then. */
export const FIRST = { limit: 5, now: NOW };
export const SITE = 'shop';

let attempts = 0;

/** An attempt to change something. Each has its own identifier, as in the product. */
export function actOf(person: Person, at = NOW): Act {
  attempts += 1;
  return { id: `act-${String(attempts).padStart(6, '0')}`, at, person };
}

/** What somebody changes about their own passkeys, in the session that has their name or this one. */
export function ownActOf(person: Person, session = person.id): OwnAct {
  return { ...actOf(person), session };
}

/** What counts against the caps of a site, by the time of an answer. */
export async function spentIn({ usage }: Database, at = NOW, site = SITE): Promise<number> {
  const { spent } = await usage.inMonth(site, dayOf(at));
  return spent;
}

/** What two calls of a model cost. */
export function costOf(model: string, nanoUsd: number): ModelCost {
  return { model, calls: 2, usage: { fresh: 10, cacheRead: 3, cacheWrite: 1, out: 4 }, nanoUsd };
}

export function linkOf(name: string, until = NOW + DAY): { hash: string; until: number } {
  return { hash: `link-${name}`, until };
}

export function passkeyOf(id: string, more: Partial<Passkey> = {}): Passkey {
  const transports = ['internal'];
  return {
    id,
    name: 'Laptop',
    publicKey: 'key',
    signCount: 0,
    transports,
    createdAt: NOW,
    ...more,
  };
}

export function sessionOf(id: string, more: Partial<NewSession> = {}): NewSession {
  const times = { startedAt: NOW, expiresAt: NOW + DAY };
  return { id, tokenHash: `token-${id}`, browser: 'Firefox', ...times, ...more };
}

/** Uses the link of this name, with a new passkey and session of the same name. */
export async function joins(
  { signIn }: Database,
  person: { id: string; name: string },
  link: string,
  at = NOW,
): Promise<Person> {
  const passkey = passkeyOf(link, { createdAt: at });
  const session = sessionOf(link, { startedAt: at, expiresAt: at + DAY });
  await signIn.join({ person, linkHash: `link-${link}` }, passkey, session);
  return must(await signIn.session(`token-${link}`, at)).person;
}

/** An owner who has signed in. */
export async function givenOwner(database: Database, id = 'ana', at = NOW): Promise<Person> {
  const owner = { id, name: id, email: `${id}@example.test` };
  await database.people.addOwner({ ...owner, link: linkOf(id, at + DAY) }, at);
  return joins(database, owner, id, at);
}

/** Somebody with this role who has signed in. */
export async function givenPerson(
  database: Database,
  owner: Person,
  { id, role, at = NOW }: { id: string; role: Role; at?: number },
): Promise<Person> {
  const member = { id, name: id, email: `${id}@example.test`, role, link: linkOf(id, at + DAY) };
  await database.people.invite(actOf(owner, at), member);
  return joins(database, member, id, at);
}

/** A site that visitors can use, and its owner. */
export async function givenSite(
  database: Database,
  settings: Partial<SiteSettings> = {},
): Promise<Person> {
  const owner = await givenOwner(database);
  await database.sites.create(actOf(owner), { id: SITE, settings: sampleSettings(settings) });
  return owner;
}

interface NewText extends Partial<Draft> {
  id: string;
  site?: string;
  isDraft?: boolean;
}

/** A text with one revision, which visitors get unless it is a draft. */
export async function givenText(
  { texts }: Database,
  owner: Person,
  { id, site = SITE, body = 'x', isDraft = false, ...more }: NewText,
): Promise<void> {
  await texts.create(actOf(owner), { id, site, draft: sampleDraft(body, more) });
  if (!isDraft) {
    await texts.publish(actOf(owner), { id, revision: 1, expected: 0 });
  }
}

export function conversationOf(id: string): Conversation {
  return { id, site: SITE, locale: 'ro', startedAt: NOW, expiresAt: NOW + DAY };
}

export function visitorOf(conversation: string): Visitor {
  return { site: SITE, tokenHash: `hash-${conversation}` };
}

export async function givenChat({ chats }: Database, id = 'c'): Promise<Visitor> {
  const visitor = visitorOf(id);
  await chats.open(conversationOf(id), visitor.tokenHash);
  return visitor;
}

let looks = 0;

/** What a new visitor is answered from at this moment: the texts of staff, then the pages. */
export async function publicTexts(
  { chats }: Database,
  { now = NOW, site = SITE }: { now?: number; site?: string } = {},
): Promise<PublishedText[]> {
  looks += 1;
  const id = `look-${looks}`;
  const visitor = { ...visitorOf(id), site };
  const conversation = { ...conversationOf(id), site, startedAt: now, expiresAt: now + DAY };
  await chats.open(conversation, visitor.tokenHash);
  const begun = await chats.begin(visitor, turnOf('look', { now }));
  await chats.removeOwn(visitor);
  const texts = begun.state === 'new' ? begun.texts : [];
  return inOrder(texts);
}

export function turnOf(id: string, more: Partial<NewTurn> = {}): NewTurn {
  return { id, attempt: `${id}-first`, question: 'Când?', now: NOW, ...more };
}

/** The end of the first attempt of this turn. */
export function finishOf(turn: string, answer: string | null, more: Partial<Finish> = {}): Finish {
  return {
    conversation: 'c',
    turn,
    attempt: `${turn}-first`,
    answer,
    outcome: answer === null ? 'fallback' : 'answered',
    sources: answer === null ? [] : [{ title: 'Program', url: null }],
    behind: [],
    record: sampleRecord({ reason: answer === null ? 'not in the texts' : 'shown' }),
    at: NOW,
    expiresAt: NOW + DAY,
    ...more,
  };
}
