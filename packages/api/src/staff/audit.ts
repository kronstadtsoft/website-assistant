import { valid } from '../shared/valid.ts';
import { After, cursorOf } from './after.ts';
import { staffRoutes } from './staff-context.ts';

/** Who changed what in the panel, the newest first. */
export const auditRoutes = staffRoutes().get('/', valid('query', After), async (context) =>
  context.json(await context.var.staff.audit(cursorOf(context.req.valid('query')))),
);
