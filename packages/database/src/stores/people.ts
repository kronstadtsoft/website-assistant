import { type Link, type Member, type PeopleStore, Role } from '@website-assistant/core';
import { refuseUnless, unchanged } from '../guard.ts';
import { asFlag, type Row } from '../row.ts';
import { all, first, insertInto, type Sql, type Statement, sql, write } from '../sql.ts';
import { acting, writeDown } from './act.ts';

/** Stands in the audit log for whoever controls the installation. */
const INSTALLER = { id: 'installer', name: 'Installer' };

export function createPeopleStore(db: Sql, workspace: string): PeopleStore {
  const members = sql`select * from person where workspace = ${workspace}`;
  return {
    ...arrivals(db, workspace),
    ...changes(db, workspace),

    async list() {
      const rows = await all(db, sql`${members} order by name, id`);
      return rows.map((row) => memberOf(row));
    },

    async read(id) {
      const row = await first(db, sql`${members} and id = ${id}`);
      return row && memberOf(row);
    },
  };
}

function arrivals(db: Sql, workspace: string): Pick<PeopleStore, 'invite' | 'addOwner'> {
  function newPerson({ link, ...person }: NewPerson): Statement[] {
    const same = sql`select 1 from person
      where workspace = ${workspace} and email = ${person.email}`;
    return [
      refuseUnless(sql`not exists (${same})`, 'taken'),
      insertInto('person', {
        workspace,
        ...person,
        admitted: 0,
        access: 0,
        wants_alerts: 1,
        link_hash: link.hash,
        link_until: link.until,
      }),
    ];
  }

  return {
    async invite(act, { id, name, email, role, link }) {
      const done = { action: 'person.invited', target: { id, name }, detail: role } as const;
      await write(
        db,
        ...acting(workspace, act, done),
        ...newPerson({ id, name, email, role, link }),
      );
    },

    async addOwner({ id, name, email, link }, at) {
      const role = 'owner';
      const done = { action: 'person.invited', target: { id, name }, detail: role } as const;
      await write(
        db,
        writeDown(workspace, { id: `added-${id}`, at, person: INSTALLER }, done),
        ...newPerson({ id, name, email, role, link }),
      );
    },
  };
}

function changes(
  db: Sql,
  workspace: string,
): Omit<PeopleStore, 'list' | 'read' | 'invite' | 'addOwner'> {
  function one(id: string): Statement {
    return sql`workspace = ${workspace} and id = ${id}`;
  }
  function nameOf(id: string): { id: string; name: Statement } {
    return { id, name: sql`select name from person where ${one(id)}` };
  }
  function asSeen(id: string, access: number): Statement[] {
    return unchanged(sql`person where ${one(id)}`, sql`access = ${access}`);
  }

  return {
    async reset(act, { id, expected, link }) {
      await write(
        db,
        ...acting(workspace, act, { action: 'person.reset', target: nameOf(id) }),
        ...asSeen(id, expected),
        // Their sessions go with their passkeys.
        sql`delete from passkey where workspace = ${workspace} and person_id = ${id}`,
        sql`update person set admitted = 0, access = access + 1,
            link_hash = ${link.hash}, link_until = ${link.until}
          where ${one(id)}`,
      );
    },

    async changeRole(act, { id, expected, role }) {
      const done = { action: 'person.role', target: nameOf(id), detail: role } as const;
      await write(
        db,
        ...acting(workspace, act, done),
        ...asSeen(id, expected),
        // Whoever made the link knew it for the old role.
        sql`update person set role = ${role}, access = access + 1,
            link_hash = null, link_until = null
          where ${one(id)}`,
      );
    },

    async wantAlerts(act, wanted) {
      await write(
        db,
        ...acting(workspace, act, { action: 'self.alerts', detail: wanted ? 'on' : 'off' }),
        sql`update person set wants_alerts = ${asFlag(wanted)} where ${one(act.person.id)}`,
      );
    },

    async remove(act, { id, evenOwner }) {
      const them = sql`person where ${one(id)}`;
      await write(
        db,
        ...acting(workspace, act, { action: 'person.removed', target: nameOf(id) }),
        refuseUnless(sql`exists (select 1 from ${them})`, 'not found'),
        ...(evenOwner
          ? []
          : [refuseUnless(sql`exists (select 1 from ${them} and role <> 'owner')`, 'not allowed')]),
        sql`delete from person where ${one(id)}`,
      );
    },
  };
}

interface NewPerson extends Pick<Member, 'id' | 'name' | 'email' | 'role'> {
  link: Link;
}

function memberOf(row: Row): Member {
  return {
    id: row.text('id'),
    name: row.text('name'),
    email: row.text('email'),
    role: Role.parse(row.text('role')),
    access: row.number('access'),
    admitted: row.flag('admitted'),
    wantsAlerts: row.flag('wants_alerts'),
    linkUntil: row.numberOrNull('link_until'),
  };
}
