import {
  DAY,
  type DayOfUse,
  INTERRUPTED_AFTER,
  type ModelCost,
  OUTCOMES,
  type Outcome,
  type UsageStore,
  type Use,
} from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import type { Row } from '../row.ts';
import { all, read, type Sql, type Statement, sql } from '../sql.ts';
import { inMonthOf } from './month.ts';

export function createUsageStore(db: Sql, workspace: string): UsageStore {
  return {
    async spending(site, day) {
      const inItsMonth = sql`workspace = ${workspace} and site = ${site} and ${inMonthOf(day)}`;
      const [[refused], [cost]] = await read(
        db,
        sql`select ${refusedOn(day)} from spending where ${inItsMonth}`,
        sql`select coalesce(sum(nano_usd), 0) as nano_usd from model_use where ${inItsMonth}`,
      );
      return { refusedAt: refusedAtOf(refused), nanoUsd: must(cost).number('nano_usd') };
    },

    async ended(site, now, most) {
      // In the order of the conversations page.
      const rows = await all(
        db,
        // A visitor who got the contacts because a model cannot be used is a sign of trouble too.
        sql`select started_at, coalesce(reason, 'error') as reason from turn
          where workspace = ${workspace} and site = ${site} and started_at > ${now - DAY}
            and (outcome is not null or started_at <= ${now - INTERRUPTED_AFTER})
          order by started_at desc, conversation desc, id desc limit ${most}`,
      );
      return rows.map((row) => ({
        askedAt: row.number('started_at'),
        failed: row.text('reason') === 'error',
      }));
    },

    async inMonth(site, day) {
      const ofSite = sql`workspace = ${workspace} and site = ${site}`;
      const period = sql`${ofSite} and ${inMonthOf(day)}`;
      const [activity, costs, models, [spending], [earliest]] = await read(
        db,
        sql`select day, kind, count from activity where ${period}`,
        sql`select day, sum(nano_usd) as nano_usd from model_use where ${period} group by day`,
        sql`select model, sum(calls) as calls, sum(fresh) as fresh, sum(cache_read) as cache_read,
            sum(cache_write) as cache_write, sum(out) as out, sum(nano_usd) as nano_usd
          from model_use where ${period} group by model order by sum(nano_usd) desc, model`,
        sql`select coalesce(sum(nano_usd), 0) as spent, ${refusedOn(day)}
          from spending where ${period}`,
        sql`select (select min(day) from activity where ${ofSite}) as visited,
            (select min(day) from spending where ${ofSite} and nano_usd > 0) as held,
            (select min(day) from model_use where ${ofSite}) as paid`,
      );
      return {
        ...beginOf(earliest),
        spent: spending?.number('spent') ?? 0,
        refusedAt: refusedAtOf(spending),
        days: daysFrom(activity, costs),
        models: models.map((row) => costOf(row)),
      };
    },
  };
}

/** Of all the rows of a month. */
function refusedOn(day: string): Statement {
  return sql`max(month_refused) as month_refused,
    max(case when day = ${day} then day_refused end) as day_refused`;
}

function refusedAtOf(row: Row | undefined): Use['refusedAt'] {
  return {
    month: row?.numberOrNull('month_refused') ?? null,
    day: row?.numberOrNull('day_refused') ?? null,
  };
}

function beginOf(row: Row | undefined): Pick<Use, 'since' | 'isVisited'> {
  const visited = row?.textOrNull('visited') ?? null;
  const [since = null] = ['visited', 'held', 'paid']
    .flatMap((name) => row?.textOrNull(name) ?? [])
    .toSorted();
  return { since, isVisited: visited !== null };
}

function daysFrom(activity: Row[], costs: Row[]): DayOfUse[] {
  const days = new Map<string, DayOfUse>();
  function entryOf(row: Row): DayOfUse {
    const day = row.text('day');
    const found = days.get(day) ?? { day, conversations: 0, answers: {}, nanoUsd: 0 };
    days.set(day, found);
    return found;
  }
  for (const row of costs) {
    entryOf(row).nanoUsd = row.number('nano_usd');
  }
  for (const row of activity) {
    const kind = row.text('kind');
    if (kind === 'conversation') {
      entryOf(row).conversations = row.number('count');
    } else {
      entryOf(row).answers[outcomeOf(kind)] = row.number('count');
    }
  }
  return [...days.values()].toSorted((one, other) => (one.day < other.day ? -1 : 1));
}

function outcomeOf(kind: string): Outcome {
  const found = OUTCOMES.find((outcome) => outcome === kind);
  if (!found) {
    throw new Error('activity of an unknown kind');
  }
  return found;
}

function costOf(row: Row): ModelCost {
  return {
    model: row.text('model'),
    calls: row.number('calls'),
    usage: {
      fresh: row.number('fresh'),
      cacheRead: row.number('cache_read'),
      cacheWrite: row.number('cache_write'),
      out: row.number('out'),
    },
    nanoUsd: row.number('nano_usd'),
  };
}
