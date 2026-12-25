import type { StaffApi } from '@website-assistant/api';
import { hc, parseResponse } from 'hono/client';
import { describe, expect, it, vi } from 'vitest';
import {
  explain,
  isClosed,
  isOutdated,
  isSignedOut,
  mayPass,
  refusalOf,
} from '../src/server/refusal.ts';

/** The panel's client, in front of a server that always answers the same. */
function clientOf(status: number, body: unknown): ReturnType<typeof hc<StaffApi>> {
  return hc<StaffApi>('http://localhost/api', {
    fetch: async () => Response.json(body, { status }),
  });
}

async function errorOf(status: number, body: unknown): Promise<unknown> {
  try {
    return await parseResponse(clientOf(status, body).sites.$get());
  } catch (error) {
    return error;
  }
}

describe('what the server refused', () => {
  const otherwise = 'It was not saved.';

  it('is read from the answer', async () => {
    const error = await errorOf(403, { error: 'not allowed' });
    expect(refusalOf(error)).toStrictEqual({ status: 403, reason: 'not allowed' });
    expect(refusalOf(await errorOf(502, 'x'))).toStrictEqual({ status: 502, reason: '' });
    expect(refusalOf(new Error('no network'))).toBeNull();
  });

  it('is explained by the screen first, then by what is the same everywhere', async () => {
    const error = await errorOf(409, { error: 'taken' });
    expect(explain(error, otherwise)).not.toBe(otherwise);
    expect(explain(error, otherwise, { taken: 'There is data.' })).toBe('There is data.');
    const unavailable = await errorOf(503, { error: 'unavailable' });
    expect(explain(unavailable, otherwise)).toBe(otherwise);
  });

  it('is not the network of whoever asked, unless they are offline', () => {
    const lost = new TypeError('fetch failed');
    vi.stubGlobal('navigator', { onLine: true });
    expect(explain(lost, otherwise)).toBe(otherwise);
    vi.stubGlobal('navigator', { onLine: false });
    expect(explain(lost, otherwise)).not.toBe(otherwise);
  });

  it('means signed out also when a company stands in front, but not after a wrong password', async () => {
    expect(isSignedOut(await errorOf(401, { error: 'sign in' }))).toBe(true);
    expect(isSignedOut(await errorOf(401, 'login page'))).toBe(true);
    expect(isSignedOut(await errorOf(401, { error: 'wrong' }))).toBe(false);
    expect(isSignedOut(await errorOf(403, { error: 'not allowed' }))).toBe(false);
  });

  it('is final when somebody may not have it, or when it is gone', async () => {
    expect(isClosed(await errorOf(403, { error: 'not allowed' }))).toBe(true);
    expect(isClosed(await errorOf(404, { error: 'not found' }))).toBe(true);
    expect(isClosed(await errorOf(500, { error: 'failed' }))).toBe(false);
    expect(isClosed(new Error('no network'))).toBe(false);
  });

  it('has no words for a reason that is only a name in JavaScript', async () => {
    expect(explain(await errorOf(400, { error: 'constructor' }), otherwise)).toBe(otherwise);
  });

  it('is worth another try only when the server or the network failed', async () => {
    expect(mayPass(await errorOf(503, { error: 'unavailable' }))).toBe(true);
    expect(mayPass(new Error('no network'))).toBe(true);
    expect(mayPass(await errorOf(409, { error: 'changed' }))).toBe(false);
  });

  it('can mean that the screen is old', async () => {
    expect(isOutdated(await errorOf(409, { error: 'changed' }))).toBe(true);
    expect(isOutdated(await errorOf(400, { error: 'not valid' }))).toBe(false);
    expect(isOutdated(new Error('no network'))).toBe(false);
  });
});
