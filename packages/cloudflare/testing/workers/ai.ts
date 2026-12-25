// Asks a provider from inside a Worker, whose `fetch` is not the one of Node. For the tests.
import { createProviders } from '@website-assistant/providers';
import { z } from 'zod';

interface Env {
  /** Stands in for every provider. */
  PROVIDER: string;
}

const KEY = { secret: 'sk-made-up-1234', region: 'world', workspace: null } as const;
const QUESTION = {
  system: 'system',
  reading: 'reading',
  prompt: 'prompt',
  schema: z.object({ a: z.number() }),
  maxOut: 100,
  keepReading: false,
};

export default {
  async fetch(_request: Request, { PROVIDER }: Env): Promise<Response> {
    const { check, connect } = createProviders(async (address, init) => {
      const { pathname } = new URL(address instanceof Request ? address.url : address);
      return fetch(new URL(pathname, PROVIDER), init);
    });
    const tried = await connect('gpt-luna', KEY)?.ask(QUESTION, 1000);
    return Response.json({ check: await check('openai', KEY), result: tried?.result });
  },
};
