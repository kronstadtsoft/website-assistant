// What every request goes through before anything else looks at it.
import type { MiddlewareHandler } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { refuse } from './refusals.ts';

/** These answers are for one person at one moment. */
export const neverStored: MiddlewareHandler = async (context, next) => {
  context.header('Cache-Control', 'no-store');
  return next();
};

/** `most` is in bytes. */
export function noLargerThan(most: number): MiddlewareHandler {
  return bodyLimit({ maxSize: most, onError: (context) => refuse(context, 'too large') });
}

const ONLY_READ = new Set(['GET', 'HEAD']);

/** Only our own page may change something. Browsers say where such a request comes from, and no page can change that. */
export function changesOnlyFrom(originOf: (request: Request) => string): MiddlewareHandler {
  return async (context, next) => {
    const { method, raw } = context.req;
    return ONLY_READ.has(method) || context.req.header('origin') === originOf(raw)
      ? next()
      : refuse(context, 'not allowed');
  };
}
