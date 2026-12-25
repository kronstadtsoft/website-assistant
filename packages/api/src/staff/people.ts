import { NewMember, Role } from '@website-assistant/core';
import { z } from 'zod';
import { valid } from '../shared/valid.ts';
import { CREATED, DONE, staffRoutes } from './staff-context.ts';

const Seen = z.object({ expected: z.number().int() });

/** `expected` is the `access` of the person as the panel last showed it. */
export const peopleRoutes = staffRoutes()
  .get('/', async (context) => context.json(await context.var.staff.people.list()))
  .post('/', valid('json', NewMember), async (context) =>
    context.json(await context.var.staff.people.invite(context.req.valid('json')), CREATED),
  )
  .put('/:person/role', valid('json', Seen.extend({ role: Role })), async (context) => {
    const { expected, role } = context.req.valid('json');
    await context.var.staff.people.changeRole(context.req.param('person'), expected, role);
    return context.body(null, DONE);
  })
  /** They can sign in again only with the new link. */
  .post('/:person/reset', valid('json', Seen), async (context) => {
    const { expected } = context.req.valid('json');
    const invited = await context.var.staff.people.reset(context.req.param('person'), expected);
    return context.json(invited, CREATED);
  })
  .delete('/:person', async (context) => {
    await context.var.staff.people.remove(context.req.param('person'));
    return context.body(null, DONE);
  });
