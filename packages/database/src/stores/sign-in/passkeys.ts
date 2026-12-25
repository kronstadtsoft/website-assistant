import type { Passkey, SignInStore } from '@website-assistant/core';
import { z } from 'zod';
import { refuseUnless } from '../../guard.ts';
import type { Row } from '../../row.ts';
import { all, first, type Sql, sql, write } from '../../sql.ts';
import { actingForSelf, writeDown } from '../act.ts';
import { beginSession, personOf } from './sessions.ts';

type Passkeys = Pick<SignInStore, 'passkey' | 'passkeysOf' | 'enter' | 'removePasskey'>;

export function createPasskeys(db: Sql, workspace: string): Passkeys {
  /** Those that open a session now. */
  const working = sql`select passkey.*, person.name as person_name, person.role, person.access
    from passkey join person on person.workspace = passkey.workspace
      and person.id = passkey.person_id and person.admitted = 1
    where passkey.workspace = ${workspace}`;

  return {
    async passkey(id) {
      const row = await first(db, sql`${working} and passkey.id = ${id}`);
      return row && { ...passkeyOf(row), person: personOf(row) };
    },

    async passkeysOf(person) {
      const rows = await all(
        db,
        sql`select * from passkey where workspace = ${workspace} and person_id = ${person}
          order by created_at, id`,
      );
      return rows.map((row) => passkeyOf(row));
    },

    async enter({ id, signCount, person }, session) {
      const { startedAt: at, browser } = session;
      // Many passkeys do not count and always say 0.
      const isNext =
        signCount === 0 ? sql`passkey.sign_count = 0` : sql`passkey.sign_count < ${signCount}`;
      await write(
        db,
        refuseUnless(
          sql`exists (${working} and passkey.id = ${id} and person.access = ${person.access}
            and ${isNext})`,
          'not allowed',
        ),
        sql`update passkey set sign_count = ${signCount}
          where workspace = ${workspace} and id = ${id}`,
        beginSession(workspace, id, session),
        writeDown(
          workspace,
          { id: session.id, at, person },
          { action: 'self.signed-in', detail: browser },
        ),
      );
    },

    async removePasskey(act, id) {
      const mine = sql`select id from passkey
        where workspace = ${workspace} and person_id = ${act.person.id}`;
      const name = sql`select name from passkey where workspace = ${workspace} and id = ${id}`;
      await write(
        db,
        ...actingForSelf(workspace, act, { action: 'self.passkey-removed', target: { id, name } }),
        refuseUnless(sql`exists (${mine} and id = ${id})`, 'not found'),
        refuseUnless(sql`exists (${mine} and id <> ${id})`, 'changed'),
        sql`delete from passkey where workspace = ${workspace} and id = ${id}`,
        // It may be the lost device that made it.
        sql`update person set link_hash = null, link_until = null
          where workspace = ${workspace} and id = ${act.person.id}`,
      );
    },
  };
}

function passkeyOf(row: Row): Passkey {
  return {
    id: row.text('id'),
    name: row.text('name'),
    publicKey: row.text('public_key'),
    signCount: row.number('sign_count'),
    transports: row.json('transports', z.array(z.string())),
    createdAt: row.number('created_at'),
  };
}
