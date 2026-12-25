import { once } from 'node:events';
import { createServer } from 'node:http';
import { replyOf } from '@website-assistant/providers/testing/replies';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { askWorker } from '../testing/alone.ts';

const Address = z.object({ port: z.number() });

describe('a provider, asked from a real Worker', () => {
  // The `fetch` of a Worker knows fewer options than the one of Node, and refuses the others.
  it('checks a key and writes an answer', async () => {
    const seen: string[] = [];
    const provider = createServer((request, response) => {
      seen.push(`${request.method} ${request.url}`);
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(replyOf('openai', '{"a":1}')));
    }).listen(0, '127.0.0.1');
    await once(provider, 'listening');
    const { port } = Address.parse(provider.address());
    const vars = { PROVIDER: `http://127.0.0.1:${port}` };
    expect(await askWorker('ai', { vars })).toStrictEqual({
      check: 'works',
      result: { ok: true, value: { a: 1 } },
    });
    expect(seen).toStrictEqual(['POST /v1/responses', 'GET /v1/models']);
    provider.close();
  });
});
