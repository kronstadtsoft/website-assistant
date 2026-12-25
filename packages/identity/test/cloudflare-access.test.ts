import type { Person } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { type CryptoKey, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createAccessIdentity } from '../src/index.ts';
import type { Browser } from '../testing/browser.ts';
import { type Office, openOffice } from './office.ts';

const TEAM = 'https://company.cloudflareaccess.com';
const AUDIENCE = 'the tag of the panel';
const HEADER = 'cf-access-jwt-assertion';
const ANA = 'ana@example.com';

describe('sign-in by Cloudflare Access', () => {
  let ours: CryptoKey;
  let theirs: CryptoKey;
  let keys: string;
  let office: Office;
  let browser: Browser;
  let status: number;
  let asked: string[];

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    ({ privateKey: ours } = pair);
    ({ privateKey: theirs } = await generateKeyPair('RS256'));
    keys = JSON.stringify({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1' }] });
  });

  beforeEach(async () => {
    status = 200;
    asked = [];
    office = await openOffice(({ database, ...parts }) =>
      createAccessIdentity({
        ...parts,
        team: TEAM,
        audience: AUDIENCE,
        store: database.signIn,
        fetch: async (url) => {
          asked.push(url);
          return new Response(keys, { status });
        },
      }),
    );
    browser = office.browser();
    browser.headers.set(HEADER, await ticket());
  });

  interface Ticket {
    key?: CryptoKey;
    claims?: Record<string, string>;
    issuer?: string;
    audience?: string;
    /** Seconds from now. */
    ends?: number;
  }

  async function ticket(changes: Ticket = {}): Promise<string> {
    const now = Math.floor(office.clock.at / 1000);
    return new SignJWT(changes.claims ?? { email: 'Ana@Example.com' })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(changes.issuer ?? TEAM)
      .setAudience(changes.audience ?? AUDIENCE)
      .setIssuedAt(now - 600)
      .setExpirationTime(now + (changes.ends ?? 60))
      .sign(changes.key ?? ours);
  }

  async function session(): Promise<{ email: string | null | undefined; person: Person | null }> {
    const answer = await browser.panel.session.$get();
    const { person, company } = await answer.json();
    return { email: company?.email, person };
  }

  async function admit(token = office.ownerToken): Promise<unknown> {
    const answer = await browser.company.admit.$post({ json: { token } });
    return answer.ok ? 'admitted' : answer.json();
  }

  it('knows who the company sent, and lets them in once they used their link', async () => {
    expect(await session()).toStrictEqual({ email: ANA, person: null });
    expect((await browser.panel.sites.$get()).status).toBe(401);
    expect(await admit()).toBe('admitted');
    expect(await session()).toMatchObject({ email: ANA, person: { name: 'Ana', role: 'owner' } });
    expect((await browser.panel.sites.$get()).status).toBe(200);
    expect(await admit()).toStrictEqual({ error: 'wrong' });
    expect(asked).toStrictEqual([`${TEAM}/cdn-cgi/access/certs`]);
  });

  it('lets somebody in once, also when they press twice', async () => {
    const both = await Promise.all([admit(), admit()]);
    expect(both).toContain('admitted');
    expect(both).toContainEqual({ error: 'wrong' });
  });

  it('lets nobody in with the link of somebody else', async () => {
    browser.headers.set(HEADER, await ticket({ claims: { email: 'dan@example.com' } }));
    expect(await admit()).toStrictEqual({ error: 'another address' });
    expect(await admit('another')).toStrictEqual({ error: 'wrong' });
    browser.headers.delete(HEADER);
    expect(await admit()).toStrictEqual({ error: 'sign in' });
    expect((await session()).person).toBeNull();
  });

  it('puts out whoever was reset, until they use the new link', async () => {
    await admit();
    const ana = browser;
    const { people } = ana.panel;
    const json = { name: 'Dan', email: 'dan@example.com', role: 'viewer' } as const;
    const invited = await (await people.$post({ json })).json();
    browser = office.browser();
    browser.headers.set(HEADER, await ticket({ claims: { email: json.email } }));
    expect(await admit(invited.token)).toBe('admitted');
    const reset = await people[':person'].reset.$post({
      param: { person: invited.id },
      json: { expected: must((await session()).person).access },
    });
    const { token } = await reset.json();
    expect((await session()).person).toBeNull();
    expect(await admit(invited.token)).toStrictEqual({ error: 'wrong' });
    expect(await admit(token)).toBe('admitted');
    expect((await session()).person).toMatchObject({ name: 'Dan', role: 'viewer' });
  });

  it.each<[string, Ticket]>([
    ['is for another application', { audience: 'another tag' }],
    ['is from another company', { issuer: 'https://other.cloudflareaccess.com' }],
    ['is too old', { ends: -60 }],
    ['is for a program, not a person', { claims: { common_name: 'robot' } }],
  ])('refuses a ticket that %s', async (_case, changes) => {
    await admit();
    browser.headers.set(HEADER, await ticket(changes));
    expect(await session()).toStrictEqual({ email: null, person: null });
  });

  it('refuses a ticket that somebody else signed, and what is no ticket', async () => {
    await admit();
    for (const sent of [await ticket({ key: theirs }), 'anything']) {
      browser.headers.set(HEADER, sent);
      expect(await session()).toStrictEqual({ email: null, person: null });
    }
  });

  it('fails loudly when Access does not give its keys', async () => {
    status = 500;
    expect((await browser.panel.session.$get()).status).toBe(503);
    expect(office.failures.map(({ message }) => message)).toStrictEqual([
      expect.stringMatching(/JSON Web Key Set/u),
    ]);
  });
});
