import { parse } from '@website-assistant/core';
import type { Context, Env, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';

type Part = 'json' | 'param' | 'query';
/** What a client can send, and what the request then has. */
interface Checked<Where extends Part, Form extends z.ZodType> {
  in: Record<Where, z.input<Form>>;
  out: Record<Where, z.output<Form>>;
}

const BAD_REQUEST = 400;
const IS_JSON = /^application\/json(?:;|$)/iu;

/** Checks one part of a request. Whatever has another form is refused as 'not valid'. */
export function valid<Where extends Part, Form extends z.ZodType<object>>(
  part: Where,
  form: Form,
): MiddlewareHandler<Env, string, Checked<Where, Form>> {
  return async (context, next) => {
    context.req.addValidatedData(part, parse(form, await read(context, part)));
    return next();
  };
}

async function read({ req }: Context, part: Part): Promise<unknown> {
  switch (part) {
    case 'json': {
      return readJson(req.raw);
    }
    case 'param': {
      return req.param();
    }
    case 'query': {
      const all = Object.entries(req.queries());
      return Object.fromEntries(
        all.map(([name, found]) => [name, found?.length === 1 ? found[0] : found]),
      );
    }
  }
}

/** A form on another page can send text to us, but not say that it is JSON. */
async function readJson(request: Request): Promise<unknown> {
  if (!IS_JSON.test(request.headers.get('content-type') ?? '')) {
    throw new HTTPException(BAD_REQUEST);
  }
  try {
    return await request.json();
  } catch (error) {
    throw error instanceof SyntaxError ? new HTTPException(BAD_REQUEST, { cause: error }) : error;
  }
}

const WHOLE = /^\d{1,15}$/u;
/** A whole number in an address, where everything is text. */
export const Whole = z.string().regex(WHOLE).transform(Number);
