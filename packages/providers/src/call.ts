// The only file that knows the AI library. Its defaults are not safe for us: recording, its own retries and its gateway are off.
import { createAnthropic } from '@ai-sdk/anthropic';
import { createMistral } from '@ai-sdk/mistral';
import { createOpenAI } from '@ai-sdk/openai';
import { type AiKey, type Ask, errorName, type Tried, type Usage } from '@website-assistant/core';
import {
  generateText,
  type LanguageModel,
  type LanguageModelUsage,
  NoObjectGeneratedError,
  Output,
} from 'ai';
import { z } from 'zod';
import { addressOf, type ModelSpec, workspaceHeader } from './catalogue.ts';

export interface Connection {
  key: AiKey;
  /** Milliseconds, and then it is given up. */
  within: number;
  fetch: typeof fetch;
}

type Result<T> = Tried<T>['result'];
type Failure = Extract<Result<unknown>, { ok: false }>;

export interface Called<T> {
  result: Result<T>;
  /** Null when the provider did not say what it will bill. */
  usage: Usage | null;
  /** Null when no reply came over the network. */
  status: number | null;
}

/** Only Anthropic has to be told. It keeps the instructions too, because they stand before it. */
const KEPT = { providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } } };

/** Asks once. It never throws, and a reason never holds the visitor's question. */
export async function callOnce<T>(
  spec: ModelSpec,
  connection: Connection,
  { system, reading, prompt, schema, maxOut, keepReading }: Ask<T>,
): Promise<Called<T>> {
  // The status that really came over the network. The library also puts one on replies that it could not read.
  let status: number | null = null;
  // Apart from its object, because the `fetch` of a Worker refuses to be called as the method of one.
  const { fetch } = connection;
  const watched: typeof fetch = async (...request) => {
    const response = await fetch(...request);
    ({ status } = response);
    return response;
  };
  try {
    const reply = await generateText({
      model: languageModel(spec, { ...connection, fetch: watched }),
      instructions: system,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: reading, ...(keepReading && KEPT) },
            { type: 'text', text: prompt },
          ],
        },
      ],
      output: Output.object({ schema }),
      maxOutputTokens: maxOut + spec.thinking,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(connection.within),
      telemetry: { isEnabled: false, recordInputs: false, recordOutputs: false },
      providerOptions: optionsFor(spec),
      include: { responseBody: true },
    });
    const end = endOf(spec, reply);
    const result = end === 'stop' ? { ok: true as const, value: reply.output } : stopped(end);
    return { usage: usageOf(reply.usage), status, result };
  } catch (error) {
    return { ...failureOf(error, status), status };
  }
}

function languageModel(spec: ModelSpec, { key, fetch }: Connection): LanguageModel {
  const baseURL = addressOf(spec.provider, key.region);
  const settings = { apiKey: key.secret, baseURL, fetch };
  switch (spec.provider) {
    case 'openai': {
      return createOpenAI(settings)(spec.model);
    }
    case 'mistral': {
      return createMistral(settings)(spec.model);
    }
    case 'anthropic': {
      return createAnthropic({ ...settings, headers: workspaceHeader(key) })(spec.model);
    }
  }
}

type ProviderOptions = NonNullable<Parameters<typeof generateText>[0]['providerOptions']>;

function optionsFor({ provider, effort, thinking }: ModelSpec): ProviderOptions {
  switch (provider) {
    case 'anthropic': {
      const without = thinking === 0 ? { thinking: { type: 'disabled' } } : {};
      return { anthropic: { ...(effort !== undefined && { effort }), ...without } };
    }
    case 'openai': {
      const reasoning = effort === undefined ? {} : { reasoningEffort: effort };
      return { openai: { ...reasoning, strictJsonSchema: true, store: false } };
    }
    case 'mistral': {
      return { mistral: { strictJsonSchema: true } };
    }
  }
}

const Completed = z.object({ status: z.literal('completed') });

/** Why the model stopped. The library takes an answer that OpenAI calls incomplete, without a reason, for a whole one. */
function endOf(
  { provider }: ModelSpec,
  { finishReason, response }: { finishReason: string; response: { body?: unknown } },
): string {
  const isWhole = provider !== 'openai' || Completed.safeParse(response.body).success;
  return finishReason === 'stop' && !isWhole ? 'incomplete' : finishReason;
}

function stopped(finishReason: string | undefined): Failure {
  const kind = finishReason === 'error' ? 'call' : 'reply';
  return { ok: false, kind, reason: `stopped: ${finishReason ?? 'unknown'}` };
}

/** From here on it is no answer: the provider sends us elsewhere, or refuses. */
const FIRST_OTHER_STATUS = 300;

/** Only the name of the error and the status go further. The whole error holds the visitor's question. */
function failureOf(
  error: unknown,
  status: number | null,
): { usage: Usage | null; result: Failure } {
  if (NoObjectGeneratedError.isInstance(error)) {
    const usage = error.usage ? usageOf(error.usage) : null;
    const result: Failure =
      error.finishReason === 'stop'
        ? { ok: false, kind: 'reply', reason: 'bad format' }
        : stopped(error.finishReason);
    return { usage, result };
  }
  const http = status !== null && status < FIRST_OTHER_STATUS ? 'unreadable reply, http' : 'http';
  const reason = status === null ? errorName(error) : `${http} ${status}`;
  return { usage: null, result: { ok: false, kind: 'call', reason } };
}

const Tokens = z.int().nonnegative();
const Bill = z.object({ fresh: Tokens, cacheRead: Tokens, cacheWrite: Tokens, out: Tokens });

/** Null when the provider says nothing about it, or something that cannot be. */
function usageOf({
  inputTokens = Number.NaN,
  inputTokenDetails,
  outputTokens,
}: LanguageModelUsage): Usage | null {
  const { cacheReadTokens = 0, cacheWriteTokens = 0 } = inputTokenDetails;
  const bill = Bill.safeParse({
    fresh: inputTokens - cacheReadTokens - cacheWriteTokens,
    cacheRead: cacheReadTokens,
    cacheWrite: cacheWriteTokens,
    out: outputTokens,
  });
  return bill.success && inputTokens > 0 ? bill.data : null;
}
