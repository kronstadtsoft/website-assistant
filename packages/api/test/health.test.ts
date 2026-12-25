import { HOUR } from '@website-assistant/core';
import { describe, expect, it } from 'vitest';
import { openPanel } from './panel.ts';

describe('the health of the panel', () => {
  it('is good when the database answers, also for somebody who is not signed in', async () => {
    const { health, who } = await openPanel();
    who.person = null;
    const answer = await health();
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    expect(await answer.json()).toStrictEqual({ ok: true });
  });

  it('is bad when it does not, without a word about why', async () => {
    const error = new Error('secret address');
    const { guest } = await openPanel();
    const list = async (): Promise<never> => {
      throw error;
    };
    const { shop } = guest;
    const { health, failures } = await openPanel('owner', {
      staffFor: () => ({ ...shop.staff, sites: { ...shop.staff.sites, list } }),
    });
    const answer = await health();
    expect(answer.status).toBe(503);
    expect(await answer.json()).toStrictEqual({ error: 'unavailable' });
    expect(failures).toStrictEqual([error]);
  });
});

describe('the health of what the timer does', () => {
  it('is bad until the timer has run, and when something is late', async () => {
    const { health, who, guest } = await openPanel();
    who.person = null;
    expect((await health('/chores')).status).toBe(503);
    await guest.shop.office.chores.run('look for trouble');
    const good = await health('/chores');
    expect(good.status).toBe(200);
    expect(await good.json()).toStrictEqual({ ok: true, late: [] });
    guest.shop.parts.clock.at += HOUR;
    const bad = await health('/chores');
    expect(bad.status).toBe(503);
    expect(await bad.json()).toStrictEqual({
      ok: false,
      late: ['go on with backups', 'read websites', 'look for trouble'],
    });
  });
});
