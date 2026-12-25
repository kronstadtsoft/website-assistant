import { type NewSession, type Person, Role, type SignInStore } from '@website-assistant/core';
import type { Row } from '../../row.ts';
import { first, insertInto, type Sql, type Statement, sql, write } from '../../sql.ts';

type Sessions = Pick<SignInStore, 'session' | 'byEmail' | 'leave'>;

export function createSessions(db: Sql, workspace: string): Sessions {
  const person = sql`person.id as person_id, person.name as person_name, person.role, person.access`;
  return {
    async session(tokenHash, now) {
      const row = await first(
        db,
        sql`select session.id, session.passkey_id, session.started_at, ${person} from session
          join passkey on passkey.workspace = session.workspace and passkey.id = session.passkey_id
          join person on person.workspace = passkey.workspace and person.id = passkey.person_id
          where session.workspace = ${workspace} and session.token_hash = ${tokenHash}
            and session.expires_at > ${now} and person.admitted = 1`,
      );
      return (
        row && {
          id: row.text('id'),
          person: personOf(row),
          passkey: row.text('passkey_id'),
          startedAt: row.number('started_at'),
        }
      );
    },

    async byEmail(email) {
      const row = await first(
        db,
        sql`select ${person} from person
          where workspace = ${workspace} and email = ${email} and admitted = 1`,
      );
      return row && personOf(row);
    },

    async leave(session) {
      await write(db, sql`delete from session where workspace = ${workspace} and id = ${session}`);
    },
  };
}

/** A session lives as long as the passkey that opened it. */
export function beginSession(workspace: string, passkey: string, session: NewSession): Statement {
  return insertInto('session', {
    workspace,
    id: session.id,
    token_hash: session.tokenHash,
    passkey_id: passkey,
    started_at: session.startedAt,
    expires_at: session.expiresAt,
  });
}

export function personOf(row: Row): Person {
  return {
    id: row.text('person_id'),
    name: row.text('person_name'),
    role: Role.parse(row.text('role')),
    access: row.number('access'),
  };
}
