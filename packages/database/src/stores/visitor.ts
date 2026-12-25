import type { Visitor } from '@website-assistant/core';
import { type Statement, sql } from '../sql.ts';

/** The condition for the chat of a visitor, also when it is over. */
export function ofVisitor(workspace: string, { site, tokenHash }: Visitor): Statement {
  return sql`conversation.workspace = ${workspace} and conversation.site = ${site}
    and conversation.token_hash = ${tokenHash}`;
}

/** Its time is not over, and its site was not deleted. The rows of such a chat may still be here for a while. */
export function isKept(now: number): Statement {
  return sql`conversation.expires_at > ${now} and exists (
    select 1 from site
    where site.workspace = conversation.workspace and site.id = conversation.site
  )`;
}

/** The chat of a visitor, as long as they can use it. */
export function openChat(workspace: string, visitor: Visitor, now: number): Statement {
  return sql`conversation where ${ofVisitor(workspace, visitor)} and ${isKept(now)}`;
}
