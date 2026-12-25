import { NotValidError, RefusedError } from '@website-assistant/core';
import type { Context, ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { REFUSALS, refuse } from './refusals.ts';

/** What a request gets when something went wrong. `failed` hears of the errors that are ours. */
export function answerErrors(failed: (error: Error) => void): ErrorHandler {
  return (error, context) => {
    const answer = answerFor(error, context);
    if (answer.status === REFUSALS.unavailable) {
      failed(error);
    }
    return answer;
  };
}

/** Nothing about the inside of the product is in it. */
function answerFor(error: Error, context: Context): Response {
  if (error instanceof RefusedError) {
    return refuse(context, error.reason);
  }
  if (error instanceof NotValidError) {
    return context.json({ error: 'not valid', issues: error.issues }, REFUSALS['not valid']);
  }
  return refuse(context, error instanceof HTTPException ? 'bad request' : 'unavailable');
}
