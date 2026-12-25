import type { Invited, SignInStore } from '@website-assistant/core';
import { refuseUnless } from '../../guard.ts';
import { first, insertInto, type Sql, type Statement, sql, write } from '../../sql.ts';
import { actingForSelf, writeDown } from '../act.ts';
import { beginSession } from './sessions.ts';

type Links = Pick<SignInStore, 'linked' | 'join' | 'admit' | 'linkDevice'>;

export function createLinks(db: Sql, workspace: string): Links {
  function byLink(hash: string, now: number): Statement {
    return sql`select id, name, email from person
      where workspace = ${workspace} and link_hash = ${hash} and link_until > ${now}`;
  }

  /** The link is used up, and the person is in. Their access stays the same if they were already. */
  function admission(
    { person, linkHash }: Invited,
    { id, at, browser }: { id: string; at: number; browser: string | null },
  ): Statement[] {
    return [
      refuseUnless(sql`exists (${byLink(linkHash, at)} and id = ${person.id})`, 'not found'),
      sql`update person set admitted = 1, link_hash = null, link_until = null,
          access = case when admitted = 1 then access else access + 1 end
        where workspace = ${workspace} and id = ${person.id}`,
      writeDown(workspace, { id, at, person }, { action: 'self.joined', detail: browser }),
    ];
  }

  return {
    async linked(linkHash, now) {
      const row = await first(db, byLink(linkHash, now));
      return row && { id: row.text('id'), name: row.text('name'), email: row.text('email') };
    },

    async join(who, passkey, session) {
      const { id, startedAt: at, browser } = session;
      const known = sql`select 1 from passkey where workspace = ${workspace} and id = ${passkey.id}`;
      await write(
        db,
        ...admission(who, { id, at, browser }),
        refuseUnless(sql`not exists (${known})`, 'taken'),
        insertInto('passkey', {
          workspace,
          id: passkey.id,
          person_id: who.person.id,
          name: passkey.name,
          public_key: passkey.publicKey,
          sign_count: passkey.signCount,
          transports: JSON.stringify(passkey.transports),
          created_at: passkey.createdAt,
        }),
        beginSession(workspace, passkey.id, session),
      );
    },

    async admit(who, { id, at }) {
      await write(db, ...admission(who, { id, at, browser: null }));
    },

    async linkDevice(act, { hash, until }) {
      await write(
        db,
        ...actingForSelf(workspace, act, { action: 'self.device-linked' }),
        sql`update person set link_hash = ${hash}, link_until = ${until}
          where workspace = ${workspace} and id = ${act.person.id}`,
      );
    },
  };
}
