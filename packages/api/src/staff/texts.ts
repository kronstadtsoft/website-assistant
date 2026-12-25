import { Draft, MAX_QUESTION, written } from '@website-assistant/core';
import { z } from 'zod';
import { valid } from '../shared/valid.ts';
import { CREATED, DONE, staffRoutes } from './staff-context.ts';

const NewText = z.object({ id: z.uuid(), draft: Draft });
const Trial = z.strictObject({ question: written(MAX_QUESTION), instead: NewText.nullable() });
const Change = z.object({ expected: z.number().int(), draft: Draft });
const Choice = z.object({ expected: z.number().int(), revision: z.number().int().nullable() });

/** The texts of one site. */
export const siteTextRoutes = staffRoutes()
  .get('/:site/texts', async (context) =>
    context.json(await context.var.staff.texts.list(context.req.param('site'))),
  )
  .post('/:site/texts', valid('json', NewText), async (context) => {
    const site = context.req.param('site');
    const made = await context.var.staff.texts.create({ ...context.req.valid('json'), site });
    return context.json(made, CREATED);
  })
  /** What a visitor would get, before anybody publishes the text. */
  .post('/:site/trials', valid('json', Trial), async (context) => {
    const site = context.req.param('site');
    const result = await context.var.staff.texts.ask({ ...context.req.valid('json'), site });
    return context.json(result);
  });

export const textRoutes = staffRoutes()
  .get('/:text', async (context) =>
    context.json(await context.var.staff.texts.read(context.req.param('text'))),
  )
  .put('/:text', valid('json', Change), async (context) => {
    const { expected, draft } = context.req.valid('json');
    await context.var.staff.texts.save(context.req.param('text'), expected, draft);
    return context.body(null, DONE);
  })
  /** Null takes the text away from visitors. */
  .put('/:text/published', valid('json', Choice), async (context) => {
    const { expected, revision } = context.req.valid('json');
    await context.var.staff.texts.publish(context.req.param('text'), expected, revision);
    return context.body(null, DONE);
  });
