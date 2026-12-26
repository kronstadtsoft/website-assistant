// The pictures and fonts of the looks, and a whole look as one file. A look itself is saved with the settings of a site.
import { kindOf, Look, PackedLook } from '@website-assistant/core';
import { z } from 'zod';
import { valid } from '../shared/valid.ts';
import { CREATED, staffRoutes } from './staff-context.ts';

const ToPack = z.strictObject({ look: Look });

export const lookRoutes = staffRoutes()
  .post('/files', async (context) => {
    const data = new Uint8Array(await context.req.arrayBuffer());
    return context.json(await context.var.staff.looks.add(data), CREATED);
  })
  .get('/files/:id', async (context) => {
    const { data } = await context.var.staff.looks.file(context.req.param('id'));
    return context.body(data, { headers: { 'Content-Type': kindOf(data) ?? '' } });
  })
  .post('/pack', valid('json', ToPack), async (context) =>
    context.json(await context.var.staff.looks.pack(context.req.valid('json').look)),
  )
  .post('/unpack', valid('json', PackedLook), async (context) =>
    context.json(await context.var.staff.looks.unpack(context.req.valid('json'))),
  );
