import { dayOf, type ModelCost, type MoneyStore } from '@website-assistant/core';
import { refuseUnless } from '../guard.ts';
import { insertWhen, type Sql, type Statement, sql, write } from '../sql.ts';
import { allowed } from './act.ts';
import { inMonthOf } from './month.ts';
import { siteIsThere } from './site-rows.ts';

export function createMoneyStore(db: Sql, workspace: string): MoneyStore {
  function ofSite(site: string): Statement {
    return sql`workspace = ${workspace} and site = ${site}`;
  }

  return {
    async hold({ site, amount, caps, now, by }) {
      const day = dayOf(now);
      const inThisMonth = sql`select sum(nano_usd) from spending
        where ${ofSite(site)} and ${inMonthOf(day)}`;
      const today = sql`${ofSite(site)} and day = ${day}`;
      const isOverDay = sql`nano_usd + ${amount} > ${caps.day}`;
      const isOverMonth = sql`(${inThisMonth}) + ${amount} > ${caps.month}`;
      const isThere = siteIsThere(workspace, site);
      const guard = by ? [...allowed(workspace, by), refuseUnless(isThere, 'not found')] : [];
      const row = { workspace, site, day, nano_usd: 0 };
      const results = await write(
        db,
        ...guard,
        sql`${insertWhen(isThere, 'spending', row)} on conflict do nothing`,
        sql`update spending set
            day_refused = case when ${isOverDay} and coalesce(day_refused, 0) <= ${caps.day}
              then ${caps.day} else day_refused end,
            month_refused = case when ${isOverMonth} and coalesce(month_refused, 0) <= ${caps.month}
              then ${caps.month} else month_refused end
          where ${today} and (${isOverDay} or ${isOverMonth})`,
        sql`update spending set nano_usd = nano_usd + ${amount}
          where ${today} and not (${isOverDay} or ${isOverMonth})
          returning day`,
      );
      return results.at(-1)?.length === 1 ? { site, day, amount } : null;
    },

    async settle({ site, day, amount }, costs) {
      const spent = costs.reduce((sum, { nanoUsd }) => sum + nanoUsd, 0);
      await write(
        db,
        sql`update spending set nano_usd = nano_usd - ${amount - spent}
          where ${ofSite(site)} and day = ${day}`,
        ...costs.map((cost) => addModelUse({ workspace, site, day }, cost)),
      );
    },
  };
}

function addModelUse(
  day: { workspace: string; site: string; day: string },
  { model, calls, usage, nanoUsd }: ModelCost,
): Statement {
  const { fresh, cacheRead: cache_read, cacheWrite: cache_write, out } = usage;
  const row = { ...day, model, calls, fresh, cache_read, cache_write, out, nano_usd: nanoUsd };
  // The site can be deleted while the answer is written.
  return sql`${insertWhen(siteIsThere(day.workspace, day.site), 'model_use', row)}
    on conflict (workspace, site, day, model) do update set
      calls = model_use.calls + excluded.calls,
      fresh = model_use.fresh + excluded.fresh,
      cache_read = model_use.cache_read + excluded.cache_read,
      cache_write = model_use.cache_write + excluded.cache_write,
      out = model_use.out + excluded.out,
      nano_usd = model_use.nano_usd + excluded.nano_usd`;
}
