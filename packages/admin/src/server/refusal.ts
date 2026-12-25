// What the server answers when it does not do what it was asked, and how the panel says it.
import type { Refusal } from '@website-assistant/api';
import { known } from '@website-assistant/core/values';
import { words } from '../messages/messages.ts';
import { NoAnswerError } from './deadline.ts';

const OUTDATED: readonly Refusal[] = ['changed', 'not found', 'restoring', 'taken'];
const STATUS = { signIn: 401, notAllowed: 403, notFound: 404, ours: 500 };

/** What a screen says for some refusals, when it knows better than the sentence that is used everywhere. */
export type Sentences = Partial<Record<Refusal, string>>;

interface Refused {
  status: number;
  /** Why, in the words of the server. Empty when it was not our server that answered. */
  reason: string;
}

/** Null when the server did not answer at all. The errors of `parseResponse` have no types for what is in them. */
export function refusalOf(error: unknown): Refused | null {
  const status = fieldOf(error, 'statusCode');
  return typeof status === 'number' ? { status, reason: reasonIn(error) } : null;
}

export function isRefusedAs(reason: Refusal, error: unknown): boolean {
  return refusalOf(error)?.reason === reason;
}

/** The session has ended: here, or at the company that signs its people in before they reach us. */
export function isSignedOut(error: unknown): boolean {
  const refused = refusalOf(error);
  const isUs = isRefusedAs('sign in', error);
  return refused?.status === STATUS.signIn && (isUs || refused.reason === '');
}

export function isGone(error: unknown): boolean {
  return refusalOf(error)?.status === STATUS.notFound;
}

/** This person may not have it, or it is not there. Asking again changes nothing. */
export function isClosed(error: unknown): boolean {
  return isGone(error) || refusalOf(error)?.status === STATUS.notAllowed;
}

/** A refusal stays a refusal. A server that is busy, or a network that is gone, may be there a moment later. */
export function mayPass(error: unknown): boolean {
  const refused = refusalOf(error);
  return refused === null || refused.status >= STATUS.ours;
}

/** What is on the screen is not what the server has any more, or nobody knows whether it is. */
export function isOutdated(error: unknown): boolean {
  return mayBeDone(error) || OUTDATED.some((reason) => isRefusedAs(reason, error));
}

function mayBeDone(error: unknown): boolean {
  return error instanceof NoAnswerError && error.mayBeDone;
}

function reasonIn(error: unknown): string {
  const reason = fieldOf(fieldOf(fieldOf(error, 'detail'), 'data'), 'error');
  return typeof reason === 'string' ? reason : '';
}
function fieldOf(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, name) : undefined;
}

/** `otherwise` says what could not be done. `own` has the sentences of this one screen. */
export function explain(error: unknown, otherwise: string, own: Sentences = {}): string {
  if (mayBeDone(error)) {
    return words.general.notKnown;
  }
  const refused = refusalOf(error);
  if (!refused) {
    return navigator.onLine ? otherwise : words.general.offline;
  }
  return known(own, refused.reason) ?? known(words.refused, refused.reason) ?? otherwise;
}
