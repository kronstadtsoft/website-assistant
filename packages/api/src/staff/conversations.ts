import { LOCALES, MAX_SEARCH, OUTCOMES, REASONS, written } from '@website-assistant/core';
import { z } from 'zod';
import { valid, Whole } from '../shared/valid.ts';
import { After, cursorOf, MAX_ID } from './after.ts';
import { DONE, staffRoutes } from './staff-context.ts';

const Reason = z.enum(REASONS);
const Filter = z.object({
  conversation: z.string().min(1).max(MAX_ID).optional(),
  outcome: z.enum(OUTCOMES).optional(),
  /** Can be there more than once: any of them counts. */
  reason: z
    .union([Reason.transform((reason) => [reason]), z.array(Reason).max(REASONS.length)])
    .transform((reasons) => [...new Set(reasons)])
    .optional(),
  locale: z.enum(LOCALES).optional(),
  text: written(MAX_SEARCH).optional(),
  from: Whole.optional(),
  until: Whole.optional(),
});

/** The questions that visitors asked on one site. */
export const turnRoutes = staffRoutes()
  .get('/:site/turns', valid('query', After.extend(Filter.shape)), async (context) => {
    const { at, id, reason: reasons, ...filter } = context.req.valid('query');
    const after = cursorOf({ at, id }) ?? undefined;
    const site = context.req.param('site');
    const page = await context.var.staff.conversations.list({ ...filter, reasons, after, site });
    return context.json(page);
  })
  /** The same questions, to take along. */
  .post('/:site/exports', valid('query', Filter), async (context) => {
    const { reason: reasons, ...filter } = context.req.valid('query');
    const site = context.req.param('site');
    const page = await context.var.staff.conversations.export({ ...filter, reasons, site });
    return context.json(page);
  });

export const conversationRoutes = staffRoutes()
  .get('/:id', async (context) =>
    context.json(await context.var.staff.conversations.read(context.req.param('id'))),
  )
  .delete('/:id', async (context) => {
    await context.var.staff.conversations.remove(context.req.param('id'));
    return context.body(null, DONE);
  });

export const traceRoutes = staffRoutes().get('/:id', async (context) =>
  context.json(await context.var.staff.conversations.trace(context.req.param('id'))),
);
