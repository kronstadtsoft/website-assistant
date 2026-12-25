// What both Workers have in common: the database, the traces of what fails, and how their app is made.
import { waitUntil } from 'cloudflare:workers';
import type { D1Database } from '@cloudflare/workers-types';
import { REFUSALS } from '@website-assistant/api';
import {
  type Database,
  systemClock,
  systemIds,
  type Trace,
  traceOfFailure,
} from '@website-assistant/core';
import { createDatabase, d1 } from '@website-assistant/database';
import { WORKSPACE } from './settings.ts';

interface App {
  fetch: (request: Request) => Response | Promise<Response>;
}

export interface Shared {
  database: Database;
  /** Nobody waits for a trace, and no answer fails because of one. One that cannot be saved is lost. */
  keep: (trace: Trace) => void;
  /** Leaves a trace of an error that no other trace tells about. */
  failed: (error: unknown) => void;
}

const BROKEN: App = {
  fetch: () => Response.json({ error: 'unavailable' }, { status: REFUSALS.unavailable }),
};

/** `kind` is for the traces of errors. */
export function openShared(kind: string, { DB }: { DB: D1Database }): Shared {
  const database = createDatabase(d1(DB), WORKSPACE);
  function keep(trace: Trace): void {
    waitUntil(Promise.allSettled([database.traces.save(trace)]));
  }
  return {
    database,
    keep,
    failed: (error) => keep(traceOfFailure(kind, error, { clock: systemClock, ids: systemIds })),
  };
}

/**
 * Answers the requests of a Worker with an app that is made once for its settings. Cloudflare can change them while the
 * Worker runs, and then gives it another `env`. If the app cannot be made, because a setting is missing, nothing works
 * until that is repaired, and a trace says which one.
 */
export function serve<Env extends { DB: D1Database }>(
  kind: string,
  create: (env: Env, shared: Shared) => App,
): (request: Request, env: Env) => Promise<Response> {
  let made: { env: Env; app: App } | null = null;

  function open(env: Env): App {
    const shared = openShared(kind, env);
    try {
      return create(env, shared);
    } catch (error) {
      shared.failed(error);
      return BROKEN;
    }
  }
  return async (request, env) => {
    if (made?.env !== env) {
      made = { env, app: open(env) };
    }
    return made.app.fetch(request);
  };
}
