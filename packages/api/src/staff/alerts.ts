import { z } from 'zod';
import { valid } from '../shared/valid.ts';
import { DONE, staffRoutes } from './staff-context.ts';

const Mine = z.strictObject({ wanted: z.boolean() });

export const alertRoutes = staffRoutes()
  .get('/', async (context) => context.json(await context.var.staff.alerts.state()))
  /** Whether whoever asks gets them by e-mail. */
  .put('/mine', valid('json', Mine), async (context) => {
    await context.var.staff.alerts.want(context.req.valid('json').wanted);
    return context.body(null, DONE);
  })
  .post('/test', async (context) => {
    await context.var.staff.alerts.test();
    return context.body(null, DONE);
  });
