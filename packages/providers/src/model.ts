import {
  type AiKey,
  type Ask,
  type ChatModel,
  NO_USAGE,
  type Tried,
} from '@website-assistant/core';
import { type Called, callOnce } from './call.ts';
import type { ModelSpec } from './catalogue.ts';
import { costOf, highestCostOf } from './price.ts';

export interface ModelOptions {
  key: AiKey;
  fetch: typeof fetch;
}

/** Both providers that answer from the EU ask a tenth more for it. */
const EU_PRICE = 1.1;

export function createModel(listed: ModelSpec, options: ModelOptions): ChatModel {
  const { key, fetch } = options;
  const spec = key.region === 'eu' ? timesDearer(listed, EU_PRICE) : listed;

  return {
    name: spec.name,
    highestCost: (ask) => highestCostOf(spec, ask),
    async ask<T>(ask: Ask<T>, within: number): Promise<Tried<T>> {
      const called = await callOnce(spec, { key, fetch, within }, ask);
      return {
        result: called.result,
        usage: called.usage ?? NO_USAGE,
        nanoUsd: called.usage ? costOf(spec, called.usage) : costWithoutBill(spec, called, ask),
        again: canTryAgain(called),
      };
    },
  };
}

function timesDearer(spec: ModelSpec, times: number): ModelSpec {
  return {
    ...spec,
    in: spec.in * times,
    cacheRead: spec.cacheRead * times,
    cacheWrite: spec.cacheWrite * times,
    out: spec.out * times,
  };
}

const HTTP = {
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  timeout: 408,
  conflict: 409,
  tooLarge: 413,
  unprocessable: 422,
  tooMany: 429,
  serverError: 500,
  overloaded: 529,
};
/** Refusals that no provider bills. Everything else that fails without a bill counts as the highest cost. */
const NOT_BILLED = new Set<number | null>([
  HTTP.badRequest,
  HTTP.unauthorized,
  HTTP.forbidden,
  HTTP.notFound,
  HTTP.tooLarge,
  HTTP.unprocessable,
  HTTP.tooMany,
  HTTP.overloaded,
]);
const TEMPORARY = new Set([HTTP.timeout, HTTP.conflict, HTTP.tooMany]);

function costWithoutBill(spec: ModelSpec, { status }: Called<unknown>, ask: Ask<unknown>): number {
  return NOT_BILLED.has(status) ? 0 : highestCostOf(spec, ask);
}

/** With a bill, the model did answer. It would only be paid twice. */
function canTryAgain({ usage, status }: Called<unknown>): boolean {
  return usage === null && status !== null && (TEMPORARY.has(status) || status >= HTTP.serverError);
}
