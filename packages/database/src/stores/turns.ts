import {
  type Begun,
  type ChatStore,
  dayOf,
  EARLIER,
  type Finish,
  fold,
  INTERRUPTED_AFTER,
  MAX_TURNS,
  type NewTurn,
  type Turn,
  type Visitor,
  withdrawn,
} from '@website-assistant/core';
import { REMEMBERED } from '@website-assistant/core/values';
import type { Row } from '../row.ts';
import { anyOf, type Sql, type Statement, sql, writeThenRead } from '../sql.ts';
import { countActivity } from './activity.ts';
import { conversationOf, earlierOf, turnOf } from './chat-rows.ts';
import { allPublished, publishedOf, publishedTexts } from './knowledge/published.ts';
import { currentSite, siteOf } from './site-rows.ts';
import { openChat } from './visitor.ts';

/** The questions of one chat, and their answers. */
export function createTurns(db: Sql, workspace: string): Pick<ChatStore, 'begin' | 'finish'> {
  return {
    begin: async (visitor, turn) => begin(db, workspace, { visitor, turn }),
    finish: async (finish) => end(db, workspace, finish),
  };
}

/** Questions that nobody finished in time have failed. Nothing can finish them any more. */
export function endInterrupted(which: Statement, now: number): Statement[] {
  const interrupted = sql`${which} and turn.outcome is null
    and turn.started_at <= ${now - INTERRUPTED_AFTER}`;
  return [
    countActivity(
      sql`select workspace, site, ${dayOf(now)}, 'failed', count(*) from turn
        where ${interrupted} group by workspace, site`,
    ),
    sql`update turn set outcome = 'failed', reason = 'error' where ${interrupted}`,
  ];
}

async function end(db: Sql, workspace: string, finish: Finish): Promise<Turn | null> {
  const { conversation, turn, attempt, answer, behind, at, expiresAt } = finish;
  const chat = sql`conversation where workspace = ${workspace} and id = ${conversation}`;
  const one = sql`workspace = ${workspace} and id = ${turn}
    and conversation = (select id from ${chat})`;
  const mine = sql`${one} and attempt = ${attempt} and outcome is null`;
  const isWithdrawn =
    answer === null
      ? sql`1 = 0`
      : sql`not (${allPublished(db, workspace, { site: sql`(select site from ${chat})`, refs: behind, now: at })})`;
  const changes = [
    // Never to an earlier day, because a backup may already know the later one.
    sql`update conversation set expires_at = ${expiresAt}
      where workspace = ${workspace} and id = ${conversation} and expires_at < ${expiresAt}
        and exists (select 1 from turn where ${mine})`,
    countActivity(
      sql`select workspace, site, ${dayOf(at)},
          case when ${isWithdrawn} then 'fallback' else ${finish.outcome} end, 1
        from turn where ${mine}`,
    ),
    sql`${ending(withdrawn(finish))} where ${mine} and ${isWithdrawn}`,
    // Only if the statement before did not end it.
    sql`${ending(finish)} where ${mine}`,
  ];
  const [[row]] = await writeThenRead(db, changes, sql`select * from turn where ${one}`);
  return row ? turnOf(row) : null;
}

function ending({ answer, outcome, sources, behind, record }: Finish): Statement {
  return sql`update turn set answer = ${answer}, outcome = ${outcome}, reason = ${record.reason},
    sources = ${JSON.stringify(sources)}, behind = ${JSON.stringify(behind)},
    record = ${JSON.stringify(record)},
    search = search || ${answer === null ? '' : ` ${fold(answer)}`}`;
}

/** Makes the turn, or opens it again if it failed. Then reads what is there and what the answer needs. */
async function begin(
  db: Sql,
  workspace: string,
  { visitor, turn }: { visitor: Visitor; turn: NewTurn },
): Promise<Begun> {
  const { id, attempt, question, now } = turn;
  const { site } = visitor;
  const chat = openChat(workspace, visitor, now);
  const inChat = sql`turn.workspace = ${workspace} and turn.conversation = (select id from ${chat})`;
  // The turn itself does not count, so that it can also be sent again in a chat that is full.
  const others = sql`select count(*) from turn where ${inChat} and id <> ${id}`;
  const isMine = sql`exists (
    select 1 from turn where ${inChat} and turn.id = ${id} and turn.attempt = ${attempt}
  )`;
  const until = now + INTERRUPTED_AFTER;
  const changes = [
    ...endInterrupted(inChat, now),
    sql`insert into turn
        (workspace, conversation, id, site, attempt, question, sources, behind, started_at, search)
      select workspace, id, ${id}, site, ${attempt}, ${question}, '[]', '[]', ${now}, ${fold(question)}
      from ${chat} and exists (${currentSite(workspace, site)})
        and not exists (select 1 from turn where ${inChat} and outcome is null)
        and (${others}) < ${MAX_TURNS}
      on conflict (workspace, conversation, id) do update set attempt = excluded.attempt,
        question = excluded.question, search = excluded.search, started_at = excluded.started_at,
        sources = excluded.sources, behind = excluded.behind,
        answer = null, outcome = null, reason = null, record = null, helpful = null
      where turn.outcome = 'failed'`,
    // The answer may come when the time of the chat is over.
    sql`update conversation set expires_at = ${until}
      where id = (select id from ${chat}) and workspace = ${workspace} and expires_at < ${until}
        and ${isMine}`,
  ];
  const [[conversation], [there], [current], earlier, texts] = await writeThenRead(
    db,
    changes,
    sql`select conversation.*, (select count(*) from turn where ${inChat}) as turns from ${chat}`,
    sql`select * from turn where ${inChat} and id = ${id}`,
    currentSite(workspace, site),
    sql`select question, answer, behind from turn where ${inChat}
        and outcome in ${anyOf(db, REMEMBERED)} and ${isMine}
      order by started_at desc, id desc limit ${EARLIER}`,
    publishedTexts(workspace, { site, now, when: isMine }),
  );
  if (!conversation || !current) {
    return { state: 'closed' };
  }
  if (!there) {
    return { state: conversation.number('turns') < MAX_TURNS ? 'busy' : 'closed' };
  }
  return there.text('attempt') === attempt
    ? {
        state: 'new',
        conversation: conversationOf(conversation),
        site: siteOf(current),
        earlier: earlier.map((row) => earlierOf(row)).toReversed(),
        texts: texts.map((row) => publishedOf(row)),
      }
    : begunBefore(there, question);
}

/** For a turn that another attempt has, or had. */
function begunBefore(there: Row, question: string): Begun {
  const outcome = there.textOrNull('outcome');
  if (outcome === null || outcome === 'failed') {
    return { state: 'busy' };
  }
  return there.text('question') === question
    ? { state: 'done', turn: turnOf(there) }
    : { state: 'closed' };
}
