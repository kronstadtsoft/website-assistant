import {
  type Act,
  type Cursor,
  fold,
  type ListedTurn,
  type Page,
  type TurnFilter,
} from '@website-assistant/core';
import { refuseUnless } from '../guard.ts';
import type { Row } from '../row.ts';
import {
  all,
  join,
  list,
  positionOf,
  type Sql,
  type Statement,
  sql,
  writeThenRead,
} from '../sql.ts';
import { acting } from './act.ts';
import { listedOf } from './chat-rows.ts';
import { pageOf } from './page.ts';
import { siteIsThere } from './site-rows.ts';
import { isKept } from './visitor.ts';

interface Wanted {
  limit: number;
  now: number;
}

/** The questions of all the chats of a site, as staff read them. */
export async function listTurns(
  db: Sql,
  workspace: string,
  filter: TurnFilter,
  wanted: Wanted,
): Promise<Page<ListedTurn>> {
  return pageOfTurns(await all(db, turnsBy(db, workspace, filter, wanted)), wanted);
}

/** The same, and it is written down who took them along. */
export async function exportTurns(
  db: Sql,
  workspace: string,
  { act, filter }: { act: Act; filter: TurnFilter },
  wanted: Wanted,
): Promise<Page<ListedTurn>> {
  const { site, conversation } = filter;
  const isThere =
    conversation === undefined
      ? siteIsThere(workspace, site)
      : sql`exists (select 1 from conversation where workspace = ${workspace}
          and id = ${conversation} and site = ${site} and ${isKept(wanted.now)})`;
  const [rows] = await writeThenRead(
    db,
    [
      ...acting(workspace, act, {
        action: 'conversations.exported',
        target: { id: site, name: site },
      }),
      refuseUnless(isThere, 'not found'),
    ],
    turnsBy(db, workspace, filter, wanted),
  );
  return pageOfTurns(rows, wanted);
}

function turnsBy(
  db: Sql,
  workspace: string,
  filter: TurnFilter,
  { limit, now }: Wanted,
): Statement {
  const conditions = [
    sql`turn.workspace = ${workspace}`,
    sql`turn.site = ${filter.site}`,
    isKept(now),
    ...matching(db, filter),
  ];
  return sql`select turn.id, turn.conversation, turn.question, turn.answer, turn.outcome,
      turn.reason, turn.helpful, turn.started_at, conversation.locale
    from turn join conversation on conversation.workspace = turn.workspace
      and conversation.id = turn.conversation
    where ${join(conditions, ' and ')}
    order by turn.started_at desc, turn.conversation desc, turn.id desc limit ${limit + 1}`;
}

function pageOfTurns(rows: Row[], { limit }: Wanted): Page<ListedTurn> {
  return pageOf(
    rows.map((row) => listedOf(row)),
    limit,
    ({ startedAt, conversation, id }) => ({ at: startedAt, id: `${conversation} ${id}` }),
  );
}

/** A question is known by its chat and its own identifier: the browser of the visitor made that one. */
function isAfter({ at, id }: Cursor): Statement {
  const [conversation = '', turn = ''] = id.split(' ');
  return sql`(turn.started_at, turn.conversation, turn.id) < (${at}, ${conversation}, ${turn})`;
}

function matching({ dialect }: Sql, filter: TurnFilter): Statement[] {
  const { conversation, outcome, reasons, locale, text, from, until, after } = filter;
  return [
    conversation === undefined ? [] : sql`turn.conversation = ${conversation}`,
    outcome === undefined ? [] : sql`turn.outcome = ${outcome}`,
    reasons === undefined || reasons.length === 0
      ? []
      : sql`turn.reason in (${list([...new Set(reasons)])})`,
    locale === undefined ? [] : sql`conversation.locale = ${locale}`,
    text === undefined ? [] : sql`${positionOf(dialect)}(turn.search, ${fold(text)}) > 0`,
    from === undefined ? [] : sql`turn.started_at >= ${from}`,
    until === undefined ? [] : sql`turn.started_at < ${until}`,
    after === undefined ? [] : isAfter(after),
  ].flat();
}
