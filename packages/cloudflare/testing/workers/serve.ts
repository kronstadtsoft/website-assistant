// Gets one request after the other, while somebody changes its settings. For the tests.
import type { D1Database } from '@cloudflare/workers-types';
import { serve } from '../../src/platform/serve.ts';
import { needed } from '../../src/platform/settings.ts';

interface Env {
  DB: D1Database;
  NAME?: string;
}

let made = 0;
const answer = serve<Env>('test', (env) => {
  const name = needed('NAME', env);
  made += 1;
  const app = `${name}, app ${made}`;
  return { fetch: () => new Response(app) };
});

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const first = { ...env, NAME: 'one' };
    const said: string[] = [];
    for (const settings of [first, first, env, { ...env, NAME: 'two' }]) {
      const response = await answer(request, settings);
      said.push(await response.text());
    }
    return Response.json(said);
  },
};
