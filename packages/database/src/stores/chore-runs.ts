import { CHORES, type ChoreStore } from '@website-assistant/core';
import { all, join, type Sql, sql, write } from '../sql.ts';

export function createChoreStore(db: Sql, workspace: string): ChoreStore {
  return {
    async done(chore, now) {
      await write(
        db,
        // The first time, the others are written down too, so that one that never runs is late from now on.
        sql`insert into chore_run (workspace, chore, done_at)
          values ${join(
            CHORES.map((one) => sql`(${workspace}, ${one}, ${now})`),
            ', ',
          )}
          on conflict (workspace, chore) do update set done_at = excluded.done_at
            where excluded.chore = ${chore} and excluded.done_at > chore_run.done_at`,
      );
    },

    async last() {
      const rows = await all(
        db,
        sql`select chore, done_at from chore_run where workspace = ${workspace}`,
      );
      return Object.fromEntries(rows.map((row) => [row.text('chore'), row.number('done_at')]));
    },
  };
}
