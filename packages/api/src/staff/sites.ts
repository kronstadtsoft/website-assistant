import { SiteId, SiteSettings } from '@website-assistant/core';
import { z } from 'zod';
import { valid, Whole } from '../shared/valid.ts';
import { DONE, staffRoutes } from './staff-context.ts';

const MONTH = /^\d{4}-(?:0[1-9]|1[0-2])$/u;

const NewSite = z.object({ id: SiteId, settings: SiteSettings });
const Change = z.object({ expected: z.number().int(), settings: SiteSettings });
const Seen = z.strictObject({ expected: Whole });
const Choice = z.object({ expected: z.number().int(), version: z.number().int().nullable() });
/** A month such as 2026-01. Without it, this one. */
const Period = z.strictObject({ month: z.string().regex(MONTH).optional() });

export const siteRoutes = staffRoutes()
  .get('/', async (context) => context.json(await context.var.staff.sites.list()))
  .post('/', valid('json', NewSite), async (context) => {
    const { id, settings } = context.req.valid('json');
    await context.var.staff.sites.create(id, settings);
    return context.body(null, DONE);
  })
  .put('/:site/settings', valid('json', Change), async (context) => {
    const { expected, settings } = context.req.valid('json');
    await context.var.staff.sites.save(context.req.param('site'), expected, settings);
    return context.body(null, DONE);
  })
  /** Null switches the assistant off. */
  .put('/:site/version', valid('json', Choice), async (context) => {
    const { expected, version } = context.req.valid('json');
    await context.var.staff.sites.use(context.req.param('site'), expected, version);
    return context.body(null, DONE);
  })
  .delete('/:site', valid('query', Seen), async (context) => {
    const { expected } = context.req.valid('query');
    await context.var.staff.sites.remove(context.req.param('site'), expected);
    return context.body(null, DONE);
  })
  .get('/:site/usage', valid('query', Period), async (context) => {
    const { month = null } = context.req.valid('query');
    return context.json(await context.var.staff.sites.usage(context.req.param('site'), month));
  });
