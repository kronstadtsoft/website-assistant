// What keeps strangers from spending the money of the site. The limits in these tests are the ones of a real installation.
import { must } from '@website-assistant/core/must';
import type { Browser } from '@website-assistant/identity/testing/browser';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Demo, publishDemo, readDemo } from '../local/demo.ts';
import {
  type Installation,
  type Reply,
  settings,
  startInstallation,
} from '../testing/installation.ts';
import { openChat } from '../testing/visitor.ts';

const HOW_MUCH = 'Cât costă revizia de bicicletă?';
const CENT = 10_000_000;
const TOO_MANY = 429;

describe('limits on real Workers', () => {
  let place: Installation;
  let owner: Browser;
  let demo: Demo;

  beforeAll(async () => {
    const { chat, admin } = settings();
    const price = { DEMO_MODEL: String(3 * CENT) };
    place = await startInstallation({ chat: { ...chat, ...price }, admin });
    owner = await place.newOwner('ana');
    demo = await readDemo();
    await publishDemo(owner, demo);
  }, 60_000);

  afterAll(async () => place.close());

  async function spent(): Promise<number> {
    const answer = await owner.panel.sites[':site'].usage.$get({
      param: { site: 'demo' },
      query: {},
    });
    const usage = await answer.json();
    return usage.spent;
  }

  /** In USD. */
  async function capTheDay(day: number): Promise<void> {
    const sites = await (await owner.panel.sites.$get()).json();
    const { decided } = must(sites[0]);
    const json = {
      expected: decided,
      settings: { ...demo.settings, caps: { ...demo.settings.caps, day } },
    };
    const saved = await owner.panel.sites[':site'].settings.$put({
      param: { site: 'demo' },
      json,
    });
    expect(saved.status).toBe(204);
  }

  it('the cap that the owner set is the one that counts, also for many questions at once', async () => {
    // More than the cap pays for, also when they are answered one after the other.
    const visitors = await Promise.all(Array.from({ length: 16 }, async () => openChat(place)));
    const turns = await Promise.all(visitors.map(async (visitor) => visitor.answerTo(HOW_MUCH)));
    const outcomes = new Set(turns.map(({ outcome }) => outcome));
    expect(outcomes).toStrictEqual(new Set(['answered', 'fallback']));
    const sum = await spent();
    expect(sum).toBeGreaterThan(0);
    expect(sum).toBeLessThanOrEqual(100 * CENT);
  });

  it('when the money of the day is gone, visitors get the contact until the cap is raised', async () => {
    const visitor = await openChat(place);
    await capTheDay(0);
    const before = await spent();
    expect(await visitor.answerTo(HOW_MUCH)).toMatchObject({ outcome: 'fallback', text: null });
    expect(await spent()).toBe(before);
    await capTheDay(5);
    expect(await visitor.answerTo(HOW_MUCH)).toMatchObject({ outcome: 'answered' });
  });

  // Each flood comes from a network of its own, so that no test uses up what another one needs.
  it('a flood of questions in one conversation is stopped, and only that one', async () => {
    const [one, other] = [await openChat(place, '192.0.2.1'), await openChat(place, '192.0.2.1')];
    await expectAbout(10, async () => one.ask('Bună!'));
    expect(await other.ask('Bună!')).toMatchObject({ status: 200 });
  });

  it('a flood of questions from one network is stopped, however many conversations it opens', async () => {
    const visitors = await Promise.all(
      Array.from({ length: 12 }, async () => openChat(place, '192.0.2.2')),
    );
    let last = 0;
    await expectAbout(40, async () => {
      last += 1;
      return must(visitors[last % visitors.length]).ask('Bună!');
    });
    const neighbour = await openChat(place, '192.0.2.3');
    expect(await neighbour.ask('Bună!')).toMatchObject({ status: 200 });
  });

  it('a flood of new conversations is stopped, also from many addresses of one IPv6 network', async () => {
    let last = 0;
    async function openFrom(address: string): Promise<Reply> {
      const headers = { 'CF-Connecting-IP': address };
      return place.chat('POST', '/api/demo/conversations', { body: { locale: 'ro' }, headers });
    }
    await expectAbout(20, async () => {
      last += 1;
      return openFrom(`2001:db8:1:2::${last.toString(16)}`);
    });
    expect(await openFrom('2001:db8:1:3::1')).toMatchObject({ status: 201 });
  });

  it('a flood of attempts to sign in is stopped, and whoever is signed in works on', async () => {
    const stranger = place.browser();
    await expectAbout(100, async () => stranger.auth.passkey.options.$post());
    expect((await owner.panel.sites.$get()).status).toBe(200);
  });
});

/** Cloudflare counts roughly, so a limit may let through half of its number, or twice as many. */
async function expectAbout(limit: number, call: () => Promise<{ status: number }>): Promise<void> {
  const statuses: number[] = [];
  while (statuses.at(-1) !== TOO_MANY && statuses.length <= 2 * limit) {
    const { status } = await call();
    statuses.push(status);
  }
  expect(statuses.pop()).toBe(TOO_MANY);
  expect(statuses.length).toBeGreaterThanOrEqual(limit / 2);
  expect(new Set(statuses.map((status) => Math.floor(status / 100)))).toStrictEqual(new Set([2]));
}
