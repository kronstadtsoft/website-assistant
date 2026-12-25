import { NewAiKey, PROVIDERS } from '@website-assistant/core';
import { z } from 'zod';
import { valid, Whole } from '../shared/valid.ts';
import { DONE, staffRoutes } from './staff-context.ts';

const Which = z.object({ provider: z.enum(PROVIDERS) });
const Change = z.strictObject({ key: NewAiKey, expected: z.int().nullable() });
const Seen = z.strictObject({ expected: Whole });

export const aiRoutes = staffRoutes()
  .get('/', async (context) => context.json(await context.var.staff.ai.state()))
  /** Says what the provider thinks of the key. One that it refuses is not stored. */
  .put('/keys/:provider', valid('param', Which), valid('json', Change), async (context) => {
    const { provider } = context.req.valid('param');
    const check = await context.var.staff.ai.addKey(provider, context.req.valid('json'));
    return context.json({ check });
  })
  .delete('/keys/:provider', valid('param', Which), valid('query', Seen), async (context) => {
    const { expected } = context.req.valid('query');
    await context.var.staff.ai.removeKey(context.req.valid('param').provider, expected);
    return context.body(null, DONE);
  });
