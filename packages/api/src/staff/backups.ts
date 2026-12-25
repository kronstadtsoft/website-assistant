import { z } from 'zod';
import { valid } from '../shared/valid.ts';
import { DONE, staffRoutes } from './staff-context.ts';

const MAX_NAME = 100;
const Backup = z.object({ name: z.string().max(MAX_NAME) });

/** Making and restoring take a few minutes. The timer does both, and the state shows how far it is. */
export const backupRoutes = staffRoutes()
  .get('/', async (context) => context.json(await context.var.staff.backups.state()))
  .post('/', async (context) => {
    await context.var.staff.backups.request();
    return context.body(null, DONE);
  })
  .post('/restore', valid('json', Backup), async (context) => {
    await context.var.staff.backups.restore(context.req.valid('json').name);
    return context.body(null, DONE);
  })
  .delete('/restore/:restore', async (context) => {
    await context.var.staff.backups.giveUp(context.req.param('restore'));
    return context.body(null, DONE);
  });
