import { describe, expect, it, vi } from 'vitest';
import { staff, workFor } from '../src/server/server.ts';

const sent = vi.fn<typeof fetch>(async () => Response.json([]));
vi.stubGlobal('fetch', sent);

/** What the panel says about itself with a request. */
async function headersOfRequest(): Promise<Headers> {
  await staff.sites.$get();
  return new Headers(sent.mock.lastCall?.[1]?.headers);
}

describe('a request of the panel', () => {
  it('asks a company for an answer that a program can read', async () => {
    const headers = await headersOfRequest();
    expect(headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(headers.has('X-Person')).toBe(false);
  });

  it('says for whom it is, also after somebody else signed in from another tab', async () => {
    workFor('ana');
    expect((await headersOfRequest()).get('X-Person')).toBe('ana');
    workFor('ion');
    expect((await headersOfRequest()).get('X-Person')).toBe('ana');
  });
});
