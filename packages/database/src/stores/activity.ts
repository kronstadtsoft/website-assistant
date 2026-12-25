import { type Statement, sql } from '../sql.ts';

/** `rows` gives workspace, site, day, kind and how many. Nobody counts for a site that was deleted meanwhile. */
export function countActivity(rows: Statement): Statement {
  return sql`insert into activity (workspace, site, day, kind, count)
    select counted.* from (${rows}) as counted
    where exists (
      select 1 from site where site.workspace = counted.workspace and site.id = counted.site
    )
    on conflict (workspace, site, day, kind) do update set count = activity.count + excluded.count`;
}
