import type { Act, AuditAction, AuditEntry, OwnAct, Person } from '@website-assistant/core';
import { refuseUnless } from '../guard.ts';
import { insertInto, type Statement, sql } from '../sql.ts';
import { jobIsThere } from './jobs.ts';

interface Done {
  action: AuditAction;
  /** Its name can be a query, which is read before the change. */
  target?: { id: string; name: string | Statement };
  /** Can be a query too. */
  detail?: string | number | Statement | null;
}

/**
 * The beginning of every change by staff: the person may still do this, and it is written down that they did.
 * What follows is in the same transaction, so there is never a change without its entry or the other way round.
 */
export function acting(workspace: string, act: Act, done: Done): Statement[] {
  return [...allowed(workspace, act.person), writeDown(workspace, act, done)];
}

/** For what staff do that nobody writes down: nothing is restored, and nothing about their access has changed. */
export function allowed(workspace: string, person: Person): Statement[] {
  return [
    refuseUnless(sql`not ${jobIsThere(workspace, 'restore')}`, 'restoring'),
    hasAccess(workspace, person),
  ];
}

/** For what somebody changes about how they sign in: the session in which they ask is still there. */
export function actingForSelf(workspace: string, act: OwnAct, done: Done): Statement[] {
  const session = sql`select 1 from session where workspace = ${workspace} and id = ${act.session}`;
  return [...acting(workspace, act, done), refuseUnless(sql`exists (${session})`, 'not allowed')];
}

export function actingDuringRestore(workspace: string, act: Act, done: Done): Statement[] {
  return [hasAccess(workspace, act.person), writeDown(workspace, act, done)];
}

function hasAccess(workspace: string, { id, role, access }: Person): Statement {
  return refuseUnless(
    sql`exists (
      select 1 from person where workspace = ${workspace} and id = ${id}
        and role = ${role} and access = ${access} and admitted = 1
    )`,
    'not allowed',
  );
}

export function writeDown(
  workspace: string,
  { id, at, person }: Pick<AuditEntry, 'id' | 'at' | 'person'>,
  { action, target, detail = null }: Done,
): Statement {
  return insertInto('audit', {
    workspace,
    id,
    at,
    person_id: person.id,
    person_name: person.name,
    action,
    target_id: target?.id ?? null,
    target_name: target ? sql`(${target.name})` : null,
    detail: typeof detail === 'number' ? String(detail) : detail,
  });
}
