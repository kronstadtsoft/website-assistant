import { WebsiteSettings } from '@website-assistant/core';
import { z } from 'zod';
import { valid } from '../shared/valid.ts';
import { DONE, staffRoutes } from './staff-context.ts';

/** The website as this person has seen it. */
const Seen = z.strictObject({ expected: z.number().int() });
const Change = Seen.extend({ settings: WebsiteSettings.nullable() });

/** The website that the assistant of a site reads by itself. */
export const websiteRoutes = staffRoutes()
  .get('/:site/website', async (context) =>
    context.json(await context.var.staff.website.read(context.req.param('site'))),
  )
  .get('/:site/website/pages', async (context) =>
    context.json(await context.var.staff.website.pages(context.req.param('site'))),
  )
  /** Without settings, no website is read any more. */
  .put('/:site/website', valid('json', Change), async (context) => {
    const { expected, settings } = context.req.valid('json');
    await context.var.staff.website.save(context.req.param('site'), expected, settings);
    return context.body(null, DONE);
  })
  /** It is read at once, and not when its time comes. */
  .post('/:site/website/readings', valid('json', Seen), async (context) => {
    const { expected } = context.req.valid('json');
    await context.var.staff.website.readNow(context.req.param('site'), expected);
    return context.body(null, DONE);
  });

export const pageRoutes = staffRoutes().get('/:page', async (context) =>
  context.json(await context.var.staff.website.page(context.req.param('page'))),
);
