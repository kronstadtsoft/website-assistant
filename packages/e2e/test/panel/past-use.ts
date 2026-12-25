// A month of visitors before the test begins, so that the panel has something to count.
import type { Place } from '../../app/place.ts';

const WEEK = 7;
const WEEKS = 3;
const MODELS = { 'Claude Sonnet 5.6': 800_000, 'Claude Haiku 5.5': 90_000 };
/** On this day nobody came, and staff tried their texts. */
const TRIAL = { day: 23, model: 'Claude Sonnet 5.6', answers: 80, nanoUsd: 1_000_000_000 };
/** What the panel should say of that month: conversations, questions, without an answer, failed and spent. */
export const IN_ALL = ['420', '583', '52', '6', '1,45 $'];

interface Cost {
  day: number;
  model: string;
  answers: number;
  nanoUsd: number;
}

/** Always in the month before this one, with the same numbers. */
export async function givePastUse({ data: { DB } }: Place, site: string): Promise<void> {
  const today = new Date();
  function dateOf(day: number): string {
    const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, day));
    return date.toISOString().slice(0, 'yyyy-mm-dd'.length);
  }
  const activity = DB.prepare(
    `insert into activity (workspace, site, day, kind, count) values ('main', ?, ?, ?, ?)`,
  );
  const spending = DB.prepare(
    `insert into spending (workspace, site, day, nano_usd) values ('main', ?, ?, ?)
      on conflict do update set nano_usd = nano_usd + excluded.nano_usd`,
  );
  const use = DB.prepare(
    `insert into model_use
        (workspace, site, day, model, calls, fresh, cache_read, cache_write, out, nano_usd)
      values ('main', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const days = Array.from({ length: WEEKS * WEEK }, (_, before) => before + 1).map((day) => ({
    day,
    answered: 12 + ((day * 5) % WEEK) * 4,
  }));
  const costs: Cost[] = days.flatMap(({ day, answered }) =>
    Object.entries(MODELS).map(([model, each]) => ({
      day,
      model,
      answers: answered,
      nanoUsd: each * answered,
    })),
  );
  await DB.batch([
    ...days.flatMap(({ day, answered }) =>
      Object.entries({
        conversation: answered - 4,
        answered,
        fallback: 1 + (day % 4),
        small_talk: day % 3,
        failed: day % WEEK === 0 ? 2 : 0,
      }).map(([kind, count]) => activity.bind(site, dateOf(day), kind, count)),
    ),
    ...[...costs, TRIAL].flatMap(({ day, model, answers, nanoUsd }) => [
      spending.bind(site, dateOf(day), nanoUsd),
      use.bind(
        site,
        dateOf(day),
        model,
        answers,
        answers * 900,
        answers * 4000,
        0,
        answers * 120,
        nanoUsd,
      ),
    ]),
  ]);
}
