import { type ChatStore, dayOf } from '@website-assistant/core';
import { refuseUnless } from '../guard.ts';
import { asFlagOrNull } from '../row.ts';
import { change, first, insertWhen, read, type Sql, sql, write } from '../sql.ts';
import { acting } from './act.ts';
import { countActivity } from './activity.ts';
import { chatOf, localeOf, viewOfRow } from './chat-rows.ts';
import { exportTurns, listTurns } from './history.ts';
import { siteIsOn } from './site-rows.ts';
import { createTurns, endInterrupted } from './turns.ts';
import { isKept, ofVisitor, openChat } from './visitor.ts';

export function createChatStore(db: Sql, workspace: string): ChatStore {
  return {
    ...createTurns(db, workspace),
    ...forVisitors(db, workspace),
    list: async (filter, page) => listTurns(db, workspace, filter, page),
    export: async (act, filter, page) => exportTurns(db, workspace, { act, filter }, page),

    async read(id, now) {
      const [conversation, turns] = await read(
        db,
        sql`select * from conversation
          where workspace = ${workspace} and id = ${id} and ${isKept(now)}`,
        sql`select * from turn where workspace = ${workspace} and conversation = ${id}
          order by started_at, id`,
      );
      return chatOf(conversation, turns);
    },

    async remove(act, id) {
      const chat = sql`from conversation where workspace = ${workspace} and id = ${id}`;
      await write(
        db,
        ...acting(workspace, act, { action: 'conversation.deleted', target: { id, name: id } }),
        refuseUnless(sql`exists (select 1 ${chat})`, 'not found'),
        sql`delete ${chat}`,
      );
    },

    async expire(now) {
      const [gone] = await write(
        db,
        sql`delete from conversation
          where workspace = ${workspace} and expires_at <= ${now} returning id`,
        ...endInterrupted(sql`turn.workspace = ${workspace}`, now),
      );
      return gone.length;
    },
  };
}

function forVisitors(
  db: Sql,
  workspace: string,
): Pick<ChatStore, 'open' | 'ofVisitor' | 'rate' | 'removeEmpty' | 'idOf' | 'removeOwn'> {
  return {
    async open({ id, site, locale, startedAt, expiresAt }, tokenHash) {
      const row = {
        workspace,
        id,
        site,
        locale,
        token_hash: tokenHash,
        started_at: startedAt,
        expires_at: expiresAt,
      };
      const [opened] = await write(
        db,
        sql`${insertWhen(siteIsOn(workspace, site), 'conversation', row)} returning id`,
        countActivity(
          sql`select workspace, site, ${dayOf(startedAt)}, 'conversation', 1 from conversation
            where workspace = ${workspace} and id = ${id}`,
        ),
      );
      return opened.length === 1;
    },

    async ofVisitor(visitor, now) {
      const chat = openChat(workspace, visitor, now);
      const [[conversation], turns] = await read(
        db,
        sql`select locale from ${chat}`,
        sql`select id, question, answer, outcome, sources, helpful from turn
          where workspace = ${workspace} and conversation = (select id from ${chat})
            and outcome <> 'failed'
          order by started_at, id`,
      );
      return conversation
        ? { locale: localeOf(conversation), turns: turns.map((row) => viewOfRow(row)) }
        : null;
    },

    async rate(visitor, { turn, helpful, now }) {
      const rated = await change(
        db,
        sql`update turn set helpful = ${asFlagOrNull(helpful)}
          where workspace = ${workspace} and id = ${turn} and outcome <> 'failed'
            and conversation = (select id from ${openChat(workspace, visitor, now)})
          returning id`,
      );
      return rated === 1;
    },

    async removeEmpty(visitor) {
      const removed = await change(
        db,
        sql`delete from conversation where ${ofVisitor(workspace, visitor)} and not exists
          (select 1 from turn where workspace = ${workspace} and conversation = conversation.id)
          returning id`,
      );
      return removed === 1;
    },

    async idOf(visitor) {
      const row = await first(
        db,
        sql`select id from conversation where ${ofVisitor(workspace, visitor)}`,
      );
      return row && row.text('id');
    },

    async removeOwn(visitor) {
      await write(db, sql`delete from conversation where ${ofVisitor(workspace, visitor)}`);
    },
  };
}
