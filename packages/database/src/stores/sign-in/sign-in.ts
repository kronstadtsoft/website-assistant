import type { SignInStore } from '@website-assistant/core';
import { insertInto, type Sql, sql, write } from '../../sql.ts';
import { createLinks } from './links.ts';
import { createPasskeys } from './passkeys.ts';
import { createSessions } from './sessions.ts';

/** How people of the panel get in, and stay in. */
export function createSignInStore(db: Sql, workspace: string): SignInStore {
  return {
    ...createLinks(db, workspace),
    ...createPasskeys(db, workspace),
    ...createSessions(db, workspace),

    async keepChallenge({ id, person, until }) {
      await write(
        db,
        insertInto('challenge', { workspace, id, person_id: person, expires_at: until }),
      );
    },

    async takeChallenge(id, now) {
      const [[row]] = await write(
        db,
        sql`delete from challenge
          where workspace = ${workspace} and id = ${id} and expires_at > ${now}
          returning person_id`,
      );
      return row ? { person: row.textOrNull('person_id') } : null;
    },

    async expire(now) {
      const over = sql`workspace = ${workspace} and expires_at <= ${now}`;
      const gone = await write(
        db,
        sql`delete from session where ${over} returning id`,
        sql`delete from challenge where ${over} returning id`,
      );
      return gone.flat().length;
    },
  };
}
