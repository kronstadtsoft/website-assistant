import type { Job, JobName, JobStore } from '@website-assistant/core';
import { z } from 'zod';
import { refuseUnless } from '../guard.ts';
import type { Row } from '../row.ts';
import { first, insertInto, type Sql, type Statement, sql, write } from '../sql.ts';

const Name = z.enum(['backup', 'restore']) satisfies z.ZodType<JobName>;

export function createJobStore(db: Sql, workspace: string): JobStore {
  return {
    async current() {
      const row = await first(
        db,
        sql`select id, name, state from job where workspace = ${workspace}`,
      );
      return row && jobOf(row);
    },
    async take(run, now, until) {
      const [[taken], there] = await write(
        db,
        sql`update job set run = ${run}, until = ${until}
          where workspace = ${workspace} and until <= ${now} returning id, name, state`,
        sql`select id from job where workspace = ${workspace}`,
      );
      if (taken) {
        return jobOf(taken);
      }
      return there.length > 0 ? 'busy' : null;
    },
    async save(run, state) {
      await write(db, stillAt(workspace, run), saveJob(workspace, state));
    },
    async leave(run) {
      await write(
        db,
        stillAt(workspace, run),
        sql`update job set run = null, until = 0 where workspace = ${workspace}`,
      );
    },
    async end(run) {
      await write(db, stillAt(workspace, run), endJob(workspace));
    },
  };
}

function jobOf(row: Row): Job {
  return { id: row.text('id'), name: Name.parse(row.text('name')), state: row.text('state') };
}

/** For the transactions of a run: it still has the job. */
export function stillAt(workspace: string, run: string): Statement {
  return refuseUnless(
    sql`exists (select 1 from job where workspace = ${workspace} and run = ${run})`,
    'changed',
  );
}

export function newJob(workspace: string, { id, name, state }: Job): Statement {
  return insertInto('job', { workspace, id, name, state, until: 0 });
}

export function jobIsThere(workspace: string, name: JobName): Statement {
  return sql`exists (select 1 from job where workspace = ${workspace} and name = ${name})`;
}

export function saveJob(workspace: string, state: string): Statement {
  return sql`update job set state = ${state} where workspace = ${workspace}`;
}

export function endJob(workspace: string): Statement {
  return sql`delete from job where workspace = ${workspace}`;
}
