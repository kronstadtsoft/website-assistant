import type { Staff } from '@website-assistant/core';
import { Hono } from 'hono';

export const CREATED = 201;
/** Done, and there is nothing to show for it. */
export const DONE = 204;

/** What the requests of somebody who is signed in know. */
export interface StaffContext {
  Variables: {
    /** What this person may do. */
    staff: Staff;
  };
}

export function staffRoutes(): Hono<StaffContext> {
  return new Hono<StaffContext>();
}
