import { type AuditAction, DAY, MINUTE } from '@website-assistant/core';
import { must } from '@website-assistant/core/must';
import { beforeEach, describe, expect, it } from 'vitest';
import { createPasskeyIdentity } from '../src/index.ts';
import { type Browser, enter, join } from '../testing/browser.ts';
import { type PasskeyDevice, passkeyDevice } from '../testing/passkey-device.ts';
import { type Office, ORIGIN, openOffice } from './office.ts';

describe('signing in with a passkey', () => {
  let office: Office;
  let laptop: PasskeyDevice;
  let browser: Browser;

  beforeEach(async () => {
    office = await openOffice(({ database, ...parts }) =>
      createPasskeyIdentity({ ...parts, store: database.signIn, origin: ORIGIN }),
    );
    laptop = passkeyDevice(ORIGIN);
    browser = office.browser();
  });

  async function nameOf(who: Browser): Promise<string | null> {
    const session = await who.panel.session.$get();
    const { person } = await session.json();
    return person && person.name;
  }

  /** The newest first. */
  async function history(): Promise<[AuditAction, string | null][]> {
    const { entries } = await office.database.audit.list(null, 10);
    return entries.map(({ action, detail }) => [action, detail]);
  }

  describe('a link', () => {
    it('lets its person in once they have made a passkey', async () => {
      expect(await nameOf(browser)).toBeNull();
      const opened = await browser.auth.link.$post({ json: { token: office.ownerToken } });
      expect(await opened.json()).toMatchObject({
        name: 'Ana',
        options: {
          rp: { id: 'panel.example' },
          user: { name: 'ana@example.com', displayName: 'Ana' },
          authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        },
      });
      expect(await nameOf(browser)).toBeNull();
      office.clock.at += MINUTE;
      expect(await join(browser, office.ownerToken, laptop)).toBe(204);
      expect(await nameOf(browser)).toBe('Ana');
      expect(await history()).toStrictEqual([
        ['self.joined', 'Firefox, Windows'],
        ['person.invited', 'owner'],
      ]);
    });

    it('works once', async () => {
      const late = office.browser();
      await join(browser, office.ownerToken, laptop);
      expect(await join(late, office.ownerToken, passkeyDevice(ORIGIN))).toBe(401);
      expect(await nameOf(late)).toBeNull();
    });

    it('does not work after its time', async () => {
      office.clock.at += DAY;
      expect(await join(browser, office.ownerToken, laptop)).toBe(401);
      expect(await join(browser, 'another', laptop)).toBe(401);
    });

    it('that two people open lets in only the first one who makes a passkey', async () => {
      const [first, second] = [office.browser(), office.browser()];
      const json = { token: office.ownerToken };
      const opened = await second.auth.link.$post({ json });
      const { options } = (await opened.json()) as Parameters<typeof makeWith>[0];
      expect(await join(first, office.ownerToken, laptop)).toBe(204);
      const answer = await makeWith({ options });
      const late = await second.auth.join.$post({ json: { ...json, answer } });
      expect(late.status).toBe(401);
      expect(await nameOf(second)).toBeNull();
    });

    it('lets in only one of two who use it at the same moment', async () => {
      const devices = [laptop, passkeyDevice(ORIGIN)];
      const joined = devices.map(async (device) =>
        join(office.browser(), office.ownerToken, device),
      );
      const statuses = await Promise.all(joined);
      expect(new Set(statuses)).toStrictEqual(new Set([204, 401]));
    });

    it('is not used up by a device that does not check its owner', async () => {
      const careless = passkeyDevice(ORIGIN, { checksOwner: false });
      expect(await join(browser, office.ownerToken, careless)).toBe(401);
      expect(await join(browser, office.ownerToken, laptop)).toBe(204);
    });

    it('cannot be used with the challenge of somebody who signs in', async () => {
      const options = await browser.auth.passkey.options.$post();
      const { challenge } = await options.json();
      const opened = await browser.auth.link.$post({ json: { token: office.ownerToken } });
      const asked = (await opened.json()) as Parameters<typeof makeWith>[0];
      const answer = await laptop.make({ ...asked.options, challenge });
      const json = { token: office.ownerToken, answer };
      expect((await browser.auth.join.$post({ json })).status).toBe(401);
    });
  });

  describe('a passkey', () => {
    beforeEach(async () => {
      await join(office.browser(), office.ownerToken, laptop);
    });

    it('opens the panel for a week', async () => {
      office.clock.at += MINUTE;
      expect(await enter(browser, laptop)).toBe(204);
      expect(await nameOf(browser)).toBe('Ana');
      const [newest] = await history();
      expect(newest).toStrictEqual(['self.signed-in', 'Firefox, Windows']);
      office.clock.at += 7 * DAY - 1;
      expect(await nameOf(browser)).toBe('Ana');
      office.clock.at += 1;
      expect(await nameOf(browser)).toBeNull();
    });

    it('is kept in a cookie that only this address gets', async () => {
      await enter(browser, laptop);
      const [cookie = ''] = browser.setCookies;
      expect(cookie.split('; ').slice(1).toSorted()).toStrictEqual([
        'HttpOnly',
        'Max-Age=604800',
        'Path=/',
        'SameSite=Strict',
        'Secure',
      ]);
      expect(cookie).toMatch(/^__Host-session=[0-9a-f]{64};/u);
    });

    it.each([
      ['that nobody knows', passkeyDevice(ORIGIN)],
      ['made for another address', passkeyDevice('https://panel.example.evil')],
    ])('%s opens nothing', async (_case, device) => {
      expect(await enter(browser, device)).toBe(401);
      expect(browser.setCookies).toStrictEqual([]);
    });

    it('that was used at another address opens nothing', async () => {
      const options = await browser.auth.passkey.options.$post();
      const answer = await laptop.use(await options.json(), 'https://panel.example.evil');
      const entered = await browser.auth.passkey.$post({ json: { answer } });
      expect(entered.status).toBe(401);
    });

    it('answers each challenge once, in time, and only one of ours', async () => {
      const options = await (await browser.auth.passkey.options.$post()).json();
      const json = { answer: await laptop.use(options) };
      const statuses = [
        (await browser.auth.passkey.$post({ json })).status,
        (await browser.auth.passkey.$post({ json })).status,
      ];
      const late = await (await browser.auth.passkey.options.$post()).json();
      office.clock.at += 5 * MINUTE;
      const answers = [
        await laptop.use(late),
        await laptop.use({ ...options, challenge: 'bm90IG9uZSBvZiBvdXJz' }),
      ];
      for (const answer of answers) {
        statuses.push((await browser.auth.passkey.$post({ json: { answer } })).status);
      }
      expect(statuses).toStrictEqual([204, 401, 401, 401]);
    });

    it('that belongs to somebody else opens nothing', async () => {
      const options = await (await browser.auth.passkey.options.$post()).json();
      const answer = await laptop.use(options);
      answer.response.userHandle = 'c29tZWJvZHk';
      expect((await browser.auth.passkey.$post({ json: { answer } })).status).toBe(401);
    });

    it('that was copied, and so counts from an earlier use, opens nothing', async () => {
      await enter(browser, laptop);
      await enter(browser, laptop);
      const options = await (await browser.auth.passkey.options.$post()).json();
      const answer = await laptop.use(options, ORIGIN, 1);
      expect((await browser.auth.passkey.$post({ json: { answer } })).status).toBe(401);
    });

    it.each([{ answer: undefined }, { answer: {} }, { answer: { id: '!', type: 'public-key' } }])(
      'is refused in another form: %j',
      async (json) => {
        const refused = await browser.auth.passkey.$post({ json });
        expect(refused.status).toBe(400);
      },
    );
  });

  describe('the own account', () => {
    beforeEach(async () => {
      await join(browser, office.ownerToken, laptop);
    });

    async function addPhone(): Promise<PasskeyDevice> {
      office.clock.at += MINUTE;
      const phone = passkeyDevice(ORIGIN);
      const link = await browser.own.device.$post();
      const { token } = await link.json();
      expect(await join(office.browser('CriOS/143.0 (iPhone)'), token, phone)).toBe(204);
      return phone;
    }

    async function passkeys(): Promise<{ id: string; name: string; isInUse: boolean }[]> {
      const list = await browser.own.passkeys.$get();
      return list.json();
    }

    it('gets a second device by a link, and can then do without the first one', async () => {
      const phone = await addPhone();
      const [first, second] = await passkeys();
      expect([must(first).name, must(second).name]).toStrictEqual([
        'Firefox, Windows',
        'Chrome, iPhone',
      ]);
      expect([must(first).isInUse, must(second).isInUse]).toStrictEqual([true, false]);
      const passkey = must(first).id;
      const removed = await browser.own.passkeys[':passkey'].$delete({ param: { passkey } });
      expect(removed.status).toBe(204);
      expect(await nameOf(browser)).toBeNull();
      expect(await enter(office.browser(), laptop)).toBe(401);
      expect(await enter(browser, phone)).toBe(204);
    });

    it('keeps its last passkey', async () => {
      const [only] = await passkeys();
      const param = { passkey: must(only).id };
      const refused = await browser.own.passkeys[':passkey'].$delete({ param });
      expect(refused.status).toBe(409);
      expect(await nameOf(browser)).toBe('Ana');
    });

    it('has a link for another device that works for ten minutes', async () => {
      const link = await browser.own.device.$post();
      const { token, until } = await link.json();
      expect(until).toBe(office.clock.at + 10 * MINUTE);
      office.clock.at = until;
      expect(await join(office.browser(), token, passkeyDevice(ORIGIN))).toBe(401);
    });

    it('can be changed only soon after signing in', async () => {
      office.clock.at += 15 * MINUTE;
      const [only] = await passkeys();
      const param = { passkey: must(only).id };
      const refused = [
        await browser.own.device.$post(),
        await browser.own.passkeys[':passkey'].$delete({ param }),
      ];
      const reasons = await Promise.all(refused.map(async (answer) => answer.json()));
      expect(reasons).toStrictEqual([{ error: 'sign in again' }, { error: 'sign in again' }]);
      await enter(browser, laptop);
      expect((await browser.own.device.$post()).status).toBe(201);
    });

    it('is closed to a page that was opened for somebody else', async () => {
      browser.headers.set('x-person', 'somebody else');
      expect((await browser.own.passkeys.$get()).status).toBe(401);
      expect((await browser.panel.sites.$get()).status).toBe(401);
      expect(await nameOf(browser)).toBe('Ana');
    });

    it('stays open when a page of somebody else signs out', async () => {
      browser.headers.set('x-person', 'somebody else');
      expect((await browser.own['sign-out'].$post()).status).toBe(401);
      browser.headers.delete('x-person');
      expect(await nameOf(browser)).toBe('Ana');
    });

    it('is closed after signing out, also with the old cookie', async () => {
      const old = new Map(browser.cookies);
      expect((await browser.own['sign-out'].$post()).status).toBe(204);
      expect(browser.cookies.size).toBe(0);
      const thief = office.browser();
      for (const [name, value] of old) {
        thief.cookies.set(name, value);
      }
      expect(await nameOf(thief)).toBeNull();
      expect((await thief.own.passkeys.$get()).status).toBe(401);
      expect((await browser.own['sign-out'].$post()).status).toBe(204);
    });
  });

  async function makeWith({
    options,
  }: {
    options: Parameters<PasskeyDevice['make']>[0];
  }): Promise<Awaited<ReturnType<PasskeyDevice['make']>>> {
    return passkeyDevice(ORIGIN).make(options);
  }
});
