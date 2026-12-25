// What the stores of a website and of its rounds share.
import { WebsiteSettings } from '@website-assistant/core';
import { z } from 'zod';
import type { Row } from '../../row.ts';
import { type Statement, sql } from '../../sql.ts';

const Rules = z.array(z.string());

export function oneWebsite(workspace: string, site: string | Statement): Statement {
  return sql`website where workspace = ${workspace} and site = ${site}`;
}

export function changeWebsite(workspace: string, site: string, changes: Statement): Statement {
  return sql`update website set ${changes} where workspace = ${workspace} and site = ${site}`;
}

/** Null when no website is read. */
export function settingsOf(row: Row): WebsiteSettings | null {
  const address = row.textOrNull('address');
  return address === null
    ? null
    : WebsiteSettings.parse({
        address,
        leaveOut: row.json('leave_out', Rules),
        rhythm: row.text('rhythm'),
      });
}

/** The pages of a site, each with its text if visitors are answered from it at this moment. */
export function pagesWithTexts(workspace: string, now: number): Statement {
  return sql`page left join page_text on page_text.workspace = page.workspace
      and page_text.page = page.id and page_text.expires_at > ${now}
    where page.workspace = ${workspace}`;
}
